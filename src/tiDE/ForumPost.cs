using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Drawing;
using System.Data;
using System.Linq;
using System.Text;
using System.Windows.Forms;

namespace tiDE
{
    public partial class ForumPost : UserControl
    {
        public ForumPost()
        {
            InitializeComponent();
        }

        private void linkLabel1_LinkClicked(object sender, LinkLabelLinkClickedEventArgs e)
        {
            Uri uri;
            if (!Uri.TryCreate((sender as LinkLabel).Text, UriKind.Absolute, out uri) ||
                (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
                return;
            try
            {
                System.Diagnostics.Process.Start(uri.AbsoluteUri);
            }
            catch { }
        }
    }
}
