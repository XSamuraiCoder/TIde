using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Data;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net;
using System.Runtime.Serialization.Formatters.Binary;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using System.Xml;
using System.Xml.Linq;
using WeifenLuo.WinFormsUI.Docking;
using tiDE.Runtime;

namespace tiDE
{
    public partial class StartPage : DockContent
    {
        public event EventHandler NewProject, OpenProject;
        public event EventHandler<OpenProjectArgs> RecentProjectSelected;

        private const int MaxNewsItems = 20;
        private const string UserAgent = "tiDE-StartPage/1.0 (Windows; .NET Framework)";
        private const string NoFeedsMessage =
            "You haven't enabled any news feeds.  You can change this in Tools\u2192Options\u2192General\u2192Start Page";

        // Feed state.  Written by worker threads and the UI thread, so always access under feedLock.
        private readonly object feedLock = new object();
        private List<NewsFeed> feeds = new List<NewsFeed>();
        private int feedGeneration;

        // UI-thread only.
        private bool feedsStarted;
        private volatile bool renderPending;

        public StartPage()
        {
            InitializeComponent();
            LoadRecentSolutions();
        }

        #region Recent Solutions

        private void LoadRecentSolutions()
        {
            var settings = tiDEWindow.GlobalSettings;
            if (settings == null || settings.RecentSolutions == null || settings.RecentSolutions.Count == 0)
                return;
            flowLayoutPanel1.Controls.Clear();
            BinaryFormatter format = new BinaryFormatter();
            for (int i = settings.RecentSolutions.Count - 1;
                i >= Math.Max(0, settings.RecentSolutions.Count - 10); i--)
            {
                string solution = settings.RecentSolutions[i];
                LinkLabel linkLabel = new LinkLabel();
                linkLabel.Tag = solution;
                try
                {
                    using (Stream stream = File.Open(solution, FileMode.Open, FileAccess.Read))
                        linkLabel.Text = ((tiDE.API.Solution)format.Deserialize(stream)).Name;
                    linkLabel.Click += new EventHandler(linkLabel_Click);
                    flowLayoutPanel1.Controls.Add(linkLabel);
                }
                catch { }
            }
        }

        #endregion

        #region News Feeds

        protected override void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            StartFeedsOnce();
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            if (DesignMode)
                return;
            if (!feedsStarted)
                StartFeedsOnce();
            else if (renderPending)
            {
                // A feed finished while the window handle didn't exist (e.g. while docking); catch up now.
                renderPending = false;
                RenderFeeds();
            }
        }

        private void StartFeedsOnce()
        {
            if (DesignMode || feedsStarted)
                return;
            feedsStarted = true;
            RefreshFeeds();
        }

        /// <summary>
        /// Re-reads the feed settings and reloads the news.  Call this after the options have changed.
        /// </summary>
        public void RefreshFeeds()
        {
            if (InvokeRequired)
            {
                PostToUi(RefreshFeeds);
                return;
            }

            var settings = tiDEWindow.GlobalSettings;
            List<NewsFeed> toStart = new List<NewsFeed>();
            int generation = 0;
            lock (feedLock)
            {
                generation = ++feedGeneration; // Any download still in flight for an older generation is ignored.
                feeds = new List<NewsFeed>();
                if (settings != null && settings.DisplayCemetechFeed)
                    feeds.Add(new NewsFeed("Cemetech", "https://www.cemetech.net/forum/rss.php", "cemetech.ico"));
                if (settings != null && settings.DisplayOmnimagaFeed)
                    feeds.Add(new NewsFeed("Omnimaga", "https://www.omnimaga.org/index.php?action=.xml;sa=recent;limit=10", "omnimaga.ico"));
                toStart.AddRange(feeds);
            }

            RenderFeeds();

            // Each feed downloads independently, so a slow or broken one can't hold up the other.
            foreach (NewsFeed feed in toStart)
            {
                NewsFeed current = feed;
                ThreadPool.QueueUserWorkItem(delegate { DownloadFeed(current, generation); });
            }
        }

        // Runs on a worker thread.
        private void DownloadFeed(NewsFeed feed, int generation)
        {
            List<FeedItem> items = null;
            string error = null;
            try
            {
                items = FeedParser.Parse(Download(feed.Url), feed.IconFile);
            }
            catch (Exception ex)
            {
                error = DescribeError(ex);
            }

            lock (feedLock)
            {
                if (generation != feedGeneration)
                    return; // Superseded by a newer refresh.
                feed.Loading = false;
                feed.Error = error;
                feed.Items = items ?? new List<FeedItem>();
            }
            PostToUi(RenderFeeds);
        }

        private static string Download(string url)
        {
            try { ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12; }
            catch { }

            HttpWebRequest request = (HttpWebRequest)WebRequest.Create(url);
            request.UserAgent = UserAgent;
            request.Accept = "application/rss+xml, application/xml, text/xml, */*";
            request.Timeout = 15000;
            request.ReadWriteTimeout = 15000;
            request.AllowAutoRedirect = true;
            request.AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate;

            using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
            using (Stream stream = response.GetResponseStream())
            using (StreamReader reader = new StreamReader(stream, Encoding.UTF8, true))
                return reader.ReadToEnd();
        }

        private static string DescribeError(Exception ex)
        {
            WebException web = ex as WebException;
            if (web != null)
            {
                HttpWebResponse response = web.Response as HttpWebResponse;
                if (response != null)
                {
                    int code = (int)response.StatusCode;
                    string text = "the server returned " + code + " " + response.StatusDescription;
                    if (code == 403 || code == 429 || code == 503)
                        text += " (it may be blocking automated requests)";
                    return text;
                }
                switch (web.Status)
                {
                    case WebExceptionStatus.Timeout:
                        return "the request timed out";
                    case WebExceptionStatus.NameResolutionFailure:
                        return "could not find the server (are you offline?)";
                    case WebExceptionStatus.ConnectFailure:
                        return "could not connect to the server";
                    case WebExceptionStatus.SecureChannelFailure:
                    case WebExceptionStatus.TrustFailure:
                        return "the secure connection failed (" + web.Message + ")";
                }
            }
            return ex.Message;
        }

        // Safe to call from any thread.
        private void PostToUi(Action action)
        {
            if (IsDisposed)
                return;
            try
            {
                if (IsHandleCreated)
                {
                    BeginInvoke(action);
                    return;
                }
            }
            catch (ObjectDisposedException)
            {
                return; // The page was closed while a download was in flight.
            }
            catch (InvalidOperationException) { }
            // No handle right now; OnHandleCreated will repaint the news.
            renderPending = true;
        }

        // UI thread only.
        private void RenderFeeds()
        {
            if (IsDisposed)
                return;
            if (InvokeRequired)
            {
                PostToUi(RenderFeeds);
                return;
            }

            List<FeedItem> items = new List<FeedItem>();
            List<string> problems = new List<string>();
            bool loading = false;
            int enabled;
            lock (feedLock)
            {
                enabled = feeds.Count;
                foreach (NewsFeed feed in feeds)
                {
                    if (feed.Loading)
                        loading = true;
                    else if (feed.Error != null)
                        problems.Add("Couldn't load " + feed.Name + ": " + feed.Error);
                    else
                        items.AddRange(feed.Items);
                }
            }

            FeedItem[] newest = items.OrderByDescending(i => i.Date).Take(MaxNewsItems).ToArray();

            flowLayoutPanel2.SuspendLayout();
            ClearPanel(flowLayoutPanel2);
            if (enabled == 0)
            {
                AddNote(NoFeedsMessage);
            }
            else
            {
                if (loading && newest.Length == 0)
                    AddNote("Loading news...");
                foreach (string problem in problems)
                    AddNote(problem);
                foreach (FeedItem item in newest)
                    flowLayoutPanel2.Controls.Add(CreatePost(item));
                if (!loading && newest.Length == 0 && problems.Count == 0)
                    AddNote("There are no recent posts.");
            }
            flowLayoutPanel2.ResumeLayout(true);
        }

        private static void ClearPanel(Panel panel)
        {
            Control[] old = panel.Controls.Cast<Control>().ToArray();
            panel.Controls.Clear();
            foreach (Control control in old)
                control.Dispose();
        }

        private void AddNote(string text)
        {
            Label note = new Label();
            note.AutoSize = true;
            note.ForeColor = SystemColors.GrayText;
            note.Margin = new Padding(3, 3, 3, 6);
            note.MaximumSize = new Size(Math.Max(120, flowLayoutPanel2.ClientSize.Width - 30), 0);
            note.Text = text;
            flowLayoutPanel2.Controls.Add(note);
        }

        private static ForumPost CreatePost(FeedItem item)
        {
            ForumPost post = new ForumPost();
            post.label1.Text = item.Title;
            post.label2.Text = item.Summary;
            post.linkLabel1.Text = item.Link;
            post.pictureBox1.Image = GetFeedIcon(item.IconFile);
            return post;
        }

        private static readonly Dictionary<string, Image> IconCache = new Dictionary<string, Image>();

        private static Image GetFeedIcon(string file)
        {
            if (string.IsNullOrEmpty(file))
                return null;
            lock (IconCache)
            {
                Image image;
                if (IconCache.TryGetValue(file, out image))
                    return image;
                try
                {
                    string path = Path.Combine(RuntimeData.tiDEDirectory, file);
                    if (File.Exists(path))
                    {
                        using (Icon icon = new Icon(path, 32, 32))
                            image = icon.ToBitmap();
                    }
                }
                catch
                {
                    image = null;
                }
                IconCache[file] = image;
                return image;
            }
        }

        #endregion

        void linkLabel_Click(object sender, EventArgs e)
        {
            if (RecentProjectSelected != null)
                RecentProjectSelected(this, new OpenProjectArgs() { ProjectFile = (sender as LinkLabel).Tag as string });
        }

        private void linkLabel1_LinkClicked(object sender, LinkLabelLinkClickedEventArgs e)
        {
            if (NewProject != null)
                NewProject(this, new EventArgs());
        }

        private void linkLabel2_LinkClicked(object sender, LinkLabelLinkClickedEventArgs e)
        {
            if (OpenProject != null)
                OpenProject(this, new EventArgs());
        }
    }

    public class OpenProjectArgs : EventArgs
    {
        public string ProjectFile { get; set; }
    }

    internal sealed class NewsFeed
    {
        public readonly string Name;
        public readonly string Url;
        public readonly string IconFile;
        public bool Loading = true;
        public string Error;
        public List<FeedItem> Items = new List<FeedItem>();

        public NewsFeed(string name, string url, string iconFile)
        {
            Name = name;
            Url = url;
            IconFile = iconFile;
        }
    }

    internal sealed class FeedItem
    {
        public string Title { get; set; }
        public DateTime Date { get; set; }
        public string Link { get; set; }
        public string Summary { get; set; }
        public string IconFile { get; set; }
    }

    /// <summary>
    /// Reads the feed formats we expect to see (RSS 2.0/1.0, Atom, and SMF's own "recent posts" XML).
    /// Element names are matched without their namespace, so no text surgery on the XML is needed.
    /// </summary>
    internal static class FeedParser
    {
        private const int MaxSummaryLength = 220;
        private static readonly Regex WhitespaceRegex = new Regex(@"\s+", RegexOptions.Compiled);
        // Cemetech posts start with "Author: x  Posted: 29 Nov 2026 11:20:38 am (GMT -5)".
        private static readonly Regex HeaderRegex = new Regex(@"^\s*Author:.*?Posted:[^\r\n]*?\(GMT[^)]*\)",
            RegexOptions.Singleline | RegexOptions.Compiled);

        public static List<FeedItem> Parse(string text, string iconFile)
        {
            if (string.IsNullOrWhiteSpace(text))
                throw new FormatException("the server sent an empty response");

            text = text.TrimStart('\uFEFF', ' ', '\t', '\r', '\n');
            if (text.StartsWith("<!DOCTYPE html", StringComparison.OrdinalIgnoreCase) ||
                text.StartsWith("<html", StringComparison.OrdinalIgnoreCase))
                throw new FormatException("the server returned a web page instead of a news feed (it may be blocking automated requests)");

            XDocument document = LoadXml(text);
            XElement root = document.Root;
            if (root == null)
                throw new FormatException("the feed was empty");

            List<FeedItem> items = new List<FeedItem>();
            int index = 0;
            string kind = root.Name.LocalName.ToLowerInvariant();
            if (kind == "rss" || kind == "rdf")
            {
                foreach (XElement item in root.Descendants().Where(e => e.Name.LocalName == "item"))
                {
                    AddItem(items, iconFile, index++,
                        First(item, "title"),
                        First(item, "link"),
                        First(item, "pubDate", "date", "published", "updated"),
                        First(item, "description", "encoded", "summary", "content"));
                }
            }
            else if (kind == "feed")
            {
                foreach (XElement entry in root.Descendants().Where(e => e.Name.LocalName == "entry"))
                {
                    AddItem(items, iconFile, index++,
                        First(entry, "title"),
                        AtomLink(entry),
                        First(entry, "published", "updated"),
                        First(entry, "content", "summary"));
                }
            }
            else if (root.Elements().Any(e => e.Name.LocalName == "recent-post"))
            {
                foreach (XElement post in root.Elements().Where(e => e.Name.LocalName == "recent-post"))
                {
                    XElement topic = post.Elements().FirstOrDefault(e => e.Name.LocalName == "topic");
                    AddItem(items, iconFile, index++,
                        First(post, "subject"),
                        First(topic, "link") ?? First(post, "link"),
                        First(post, "time"),
                        First(post, "body"));
                }
            }
            else
            {
                throw new FormatException("unrecognized feed format (<" + root.Name.LocalName + ">)");
            }
            return items;
        }

        private static XDocument LoadXml(string text)
        {
            XmlReaderSettings settings = new XmlReaderSettings();
            settings.CheckCharacters = false; // Forum posts sometimes contain stray control characters.
            settings.DtdProcessing = DtdProcessing.Ignore;
            settings.XmlResolver = null;
            using (XmlReader reader = XmlReader.Create(new StringReader(text), settings))
                return XDocument.Load(reader);
        }

        private static string First(XElement parent, params string[] names)
        {
            if (parent == null)
                return null;
            foreach (string name in names)
            {
                XElement element = parent.Elements().FirstOrDefault(e => e.Name.LocalName == name);
                if (element != null && !string.IsNullOrWhiteSpace(element.Value))
                    return element.Value.Trim();
            }
            return null;
        }

        private static string AtomLink(XElement entry)
        {
            foreach (XElement link in entry.Elements().Where(e => e.Name.LocalName == "link"))
            {
                XAttribute rel = link.Attribute("rel");
                XAttribute href = link.Attribute("href");
                if (href != null && (rel == null || rel.Value == "alternate"))
                    return href.Value;
            }
            return null;
        }

        private static void AddItem(List<FeedItem> items, string iconFile, int index,
            string title, string link, string date, string html)
        {
            title = CleanText(title);
            link = SafeLink(link);
            if (title.Length == 0 && link.Length == 0)
                return;

            FeedItem item = new FeedItem();
            item.Title = title.Length == 0 ? link : title;
            item.Link = link;
            item.Date = ParseDate(date, index);
            item.Summary = MakeSummary(html);
            item.IconFile = iconFile;
            items.Add(item);
        }

        // Titles arrive HTML-encoded inside the XML (e.g. "StephenM&#039;s"), so let's decode them...
        private static string CleanText(string text)
        {
            if (string.IsNullOrEmpty(text))
                return string.Empty;
            return WhitespaceRegex.Replace(WebUtility.HtmlDecode(text), " ").Trim();
        }

        // Only web links are allowed: a feed must not be able to make us launch arbitrary files.
        private static string SafeLink(string link)
        {
            if (string.IsNullOrWhiteSpace(link))
                return string.Empty;
            Uri uri;
            if (Uri.TryCreate(link.Trim(), UriKind.Absolute, out uri) &&
                (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps))
                return uri.AbsoluteUri;
            return string.Empty;
        }

        private static DateTime ParseDate(string text, int index)
        {
            // Feeds list newest-first, so if a date can't be read, keep the feed's own order.
            DateTime fallback = DateTime.Now.AddMinutes(-index);
            if (string.IsNullOrWhiteSpace(text))
                return fallback;

            text = text.Trim()
                .Replace("Today at", DateTime.Now.ToShortDateString())
                .Replace("Yesterday at", DateTime.Now.AddDays(-1).ToShortDateString());

            DateTimeOffset offset;
            if (DateTimeOffset.TryParse(text, CultureInfo.InvariantCulture, DateTimeStyles.AssumeLocal, out offset))
                return offset.LocalDateTime;
            DateTime local;
            if (DateTime.TryParse(text, CultureInfo.CurrentCulture, DateTimeStyles.AssumeLocal, out local))
                return local;
            return fallback;
        }

        /// <summary>
        /// Turns a post's HTML into a short plain-text blurb, dropping quotes, code and signatures.
        /// </summary>
        private static string MakeSummary(string html)
        {
            if (string.IsNullOrWhiteSpace(html))
                return string.Empty;

            string text;
            try
            {
                HtmlAgilityPack.HtmlDocument document = new HtmlAgilityPack.HtmlDocument();
                document.LoadHtml(html);
                HtmlAgilityPack.HtmlNodeCollection quoted = document.DocumentNode.SelectNodes(
                    "//div[contains(@class,'quote')] | //div[@class='code']");
                if (quoted != null)
                    foreach (HtmlAgilityPack.HtmlNode node in quoted.ToList())
                        node.Remove();
                text = HtmlAgilityPack.HtmlEntity.DeEntitize(document.DocumentNode.InnerText);
            }
            catch
            {
                text = HtmlRemoval.StripTagsRegexCompiled(html);
            }

            text = HeaderRegex.Replace(text, string.Empty);
            int signature = text.IndexOf("_________________", StringComparison.Ordinal);
            if (signature >= 0)
                text = text.Substring(0, signature);
            text = WhitespaceRegex.Replace(text, " ").Trim();

            if (text.Length > MaxSummaryLength)
            {
                int cut = text.LastIndexOf(' ', MaxSummaryLength);
                text = text.Substring(0, cut > MaxSummaryLength / 2 ? cut : MaxSummaryLength) + "...";
            }
            return text;
        }
    }

    /// <summary>
    /// Methods to remove HTML from strings.
    /// </summary>
    public static class HtmlRemoval
    {
        /// <summary>
        /// Remove HTML from string with Regex.
        /// </summary>
        public static string StripTagsRegex(string source)
        {
            return Regex.Replace(source, "<.*?>", string.Empty);
        }

        /// <summary>
        /// Compiled regular expression for performance.
        /// </summary>
        static Regex _htmlRegex = new Regex("<.*?>", RegexOptions.Compiled);

        /// <summary>
        /// Remove HTML from string with compiled Regex.
        /// </summary>
        public static string StripTagsRegexCompiled(string source)
        {
            return _htmlRegex.Replace(source, string.Empty);
        }

        /// <summary>
        /// Remove HTML tags from string using char array.
        /// </summary>
        public static string StripTagsCharArray(string source)
        {
            char[] array = new char[source.Length];
            int arrayIndex = 0;
            bool inside = false;

            for (int i = 0; i < source.Length; i++)
            {
                char let = source[i];
                if (let == '<')
                {
                    inside = true;
                    continue;
                }
                if (let == '>')
                {
                    inside = false;
                    continue;
                }
                if (!inside)
                {
                    array[arrayIndex] = let;
                    arrayIndex++;
                }
            }
            return new string(array, 0, arrayIndex);
        }
    }
}