using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Windows.Forms;

namespace tiDE
{
    class CustomPanel : Panel
    {
        public CustomPanel()
            : base()
        {
            this.DoubleBuffered = true;
        }
    }
}
