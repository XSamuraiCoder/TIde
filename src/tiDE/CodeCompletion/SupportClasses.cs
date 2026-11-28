using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using ICSharpCode.TextEditor.Gui.CompletionWindow;
using ICSharpCode.TextEditor;

namespace tiDE.CodeCompletion
{
    public interface IInternalCompletionProvider : ICompletionDataProvider
    {
        char[] CodeCompletionTriggers { get; }

        string GetToolTip(TextLocation TextLocation, ICSharpCode.TextEditor.Document.IDocument Document);
    }
}
