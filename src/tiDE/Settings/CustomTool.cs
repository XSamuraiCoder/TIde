using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace tiDE.Settings
{
    /// <summary>
    /// A custom tool, user defined, to be run from the
    /// Tools>Custom Tools menu
    /// </summary>
    [Serializable]
    public class CustomTool
    {
        public string Name;
        public string FileName;
        public string Arguments;
    }
}
