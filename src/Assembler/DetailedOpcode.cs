using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace tiDE
{
    public class DetailedOpcode
    {
        public string Value { get; set; }
        public byte Length { get; set; }
        public byte InitialByte { get; set; }
        public ImmediateValueType ImmType { get; set; }
    }

    public enum ImmediateValueType
    {
        UnsignedByte,
        SignedByte,
        UnsignedWord,
        SignedWord,
        OffsetByte,
        None,
    }
}
