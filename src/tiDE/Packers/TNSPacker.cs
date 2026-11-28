using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using tiDE.API;
using tiDE.API.Utility;

namespace tiDE.Packers
{
    public class TNSPacker : IPacker
    {
        public void Pack(byte[] Output, Project Project, string OutputFile)
        {
            
        }

        public string OutputExtention
        {
            get { return "tns"; }
        }
    }
}
