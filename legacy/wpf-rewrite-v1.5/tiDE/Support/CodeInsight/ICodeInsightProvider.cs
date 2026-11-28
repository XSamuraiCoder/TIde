using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using tiDE.Panels;
using ICSharpCode.AvalonEdit.Document;

namespace tiDE.Support.CodeInsight
{
    public interface ICodeInsightProvider
    {
        string[] GetExtensions();
        string GetName();
        Breakpoint GetBreakpointForLine(string Line);
    }
}
