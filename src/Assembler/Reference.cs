using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace tiDE
{
    public class Reference
    {
        public string Key { get; set; }
        public ushort Value { get; set; }

        public Reference(string Key, ushort Value)
        {
            this.Key = Key;
            this.Value = Value;
        }
    }
}
