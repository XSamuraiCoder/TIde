using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace Basic
{
    public class Token
    {
        /// <summary>
        /// The value, in hexadecimal, of the token
        /// i.e. EF24
        /// </summary>
        public string Value { get; set; }

        /// <summary>
        /// The mnomnic of the token
        /// i.e. While 
        /// </summary>
        public string[] Mnomics { get; set; }

        /// <summary>
        /// The token group this belongs to
        /// </summary>
        public string Group { get; set; }
    }
}
