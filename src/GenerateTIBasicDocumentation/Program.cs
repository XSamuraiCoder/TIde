using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Xml.Linq;
using System.IO;

namespace GenerateTIBasicDocumentation
{
    class Program
    {
        static XDocument outputDocument;

        static void Main(string[] args)
        {
            outputDocument = new XDocument();
            outputDocument.Add(new XElement("documentation"));
            Stream stream = File.Open("Tokens.xml", FileMode.Open);
            XDocument inputDocument = XDocument.Load(stream);
            stream.Close();


        }

        static void RecursiveDocument(XElement startElement)
        {
            foreach (XElement element in startElement.Elements("Token"))
            {

                RecursiveDocument(element);
            }
        }
    }
}
