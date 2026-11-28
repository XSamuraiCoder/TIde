using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Data;
using System.Drawing;
using System.Linq;
using System.Text;
using System.Windows.Forms;
using WeifenLuo.WinFormsUI.Docking;

namespace tiDE
{
    public partial class ErrorWindow : DockContent
    {
        public ErrorWindow()
        {
            InitializeComponent();
            imageList1.Images.Add(Image.FromFile("Error.png"));
            imageList1.Images.Add(Image.FromFile("Warning.png"));
        }

        private void listView1_SelectedIndexChanged(object sender, EventArgs e)
        {
            // To do.
        }
    }
}
