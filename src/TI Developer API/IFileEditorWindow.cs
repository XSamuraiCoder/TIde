using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace tiDE.API
{
    public interface IFileEditorWindow
    {
        string File { get; set; }
        void Save();
        void Undo();
        void Redo();
        void Copy();
        void Cut();
        void Paste();
    }
}
