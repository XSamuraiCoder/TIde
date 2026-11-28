using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace tiDE.API
{
    /// <summary>
    /// An interface for packing the output from
    /// a build.  (Currently asm-only)
    /// </summary>
    public interface IPacker
    {
        /// <summary>
        /// Pack the output into a file
        /// </summary>
        void Pack(byte[] Output, Project Project, string OutputFile);
        /// <summary>
        /// The file extention produced by this packer
        /// </summary>
        string OutputExtention { get; }
    }
}
