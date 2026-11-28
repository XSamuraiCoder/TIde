using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace tiDE
{
    [Serializable]
    public class OPCode
    {
        /// <summary>
        /// What to match the opcode to
        /// </summary>
        public string Match;
        /// <summary>
        /// The binary value
        /// </summary>
        public string Value;
        /// <summary>
        /// The size of this opcode
        /// </summary>
        public byte Size;
    }
}
