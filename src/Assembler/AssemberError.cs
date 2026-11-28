using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace tiDE
{
    public class AssemblerError
    {
        public AssemblerErrorType Type;
        public string UserMessage;
        public int Line, IndexOf;
    }

    public enum AssemblerErrorType
    {
        Syntax,
        UnknownValue,
        Duplicate,
        InvalidOpcode,
        InvalidOperand,
        MissingFile,
        Undefined,
    }
}
