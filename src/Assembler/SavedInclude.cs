using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace tiDE
{
    /// <summary>
    /// Used to save details about an include file
    /// between assemblies
    /// </summary>
    public class SavedInclude
    {
        public DateTime TimeOfSave { get; set; }
        public Dictionary<string, Assembler.Constant> Constants { get; set; }
        public List<Macro> Macros { get; set; }
        public List<string> StaticDefines { get; set; }
        public string Name { get; set; }
    }
}
