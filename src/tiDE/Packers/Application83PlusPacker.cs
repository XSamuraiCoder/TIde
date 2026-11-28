using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using tiDE.API;

namespace tiDE.Packers
{
    class Application83PlusPacker : IPacker
    {
        public void Pack(byte[] Output, Project Project, string OutputFile)
        {
            throw new NotImplementedException();
        }

        public string OutputExtention
        {
            get { return "8xk"; }
        }
    }
}
