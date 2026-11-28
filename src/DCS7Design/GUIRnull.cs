using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Drawing;

namespace DCS7GUI
{
    public class GUIRnull : IDCSGUI
    {
        #region IDCSGUI Members
        public byte X
        {
            get
            {
                return 0;
            }
            set { }
        }
        public byte Y
        {
            get
            {
                return 0;
            }
            set { }
        }
        public byte Width
        {
            get
            {
                return 0;
            }
            set { }
        }
        public byte Height
        {
            get
            {
                return 0;
            }
            set { }
        }

        public byte Size
        {
            get { return 4; }
        }

        public byte Type
        {
            get { return 0; }
        }

        public string Data
        {
            get { return "FF"; }
        }

        public Bitmap Render(Bitmap image, int offsetX, int offsetY)
        {
            return image;
        }

        public IGUIContainer Parent { get; set; }

        #endregion
    }
}
