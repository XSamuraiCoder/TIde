using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace Basic
{
    public class TokenizerError
    {
        public int Line { get; set; }
        public int Index { get; set; }
        public string Message { get; set; }
    }
}
