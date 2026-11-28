using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Drawing;

namespace DCS7GUI
{
    public interface IDCSGUI
    {
        byte Size { get; }
        byte Type { get; }
        string Data { get; }
        Bitmap Render(Bitmap image, int offsetX, int offsetY);
        IGUIContainer Parent { get; set; }
        byte X { get; set; }
        byte Y { get; set; }
        byte Width { get; set; }
        byte Height { get; set; }
    }
}
