using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace Basic
{
    public class TokenizerOutput
    {
        public byte[] Output { get; set; }
        public bool Success { get; set; }
        public List<TokenizerError> Errors { get; set; }
    }
}
