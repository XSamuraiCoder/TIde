using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Data;
using System.Drawing;
using System.Linq;
using System.Text;
using System.Windows.Forms;

namespace tiDE.Packers
{
    public partial class Program83PlusWizard : Form, IProjectWizard
    {
        public Program83PlusWizard()
        {
            InitializeComponent();
        }

        private void button1_Click(object sender, EventArgs e)
        {
            this.Close();
        }

        public object ProjectData
        {
            get
            {
                return new Program83PlusProjectData()
                {
                    OnCalcName = textBox1.Text,
                };
            }
            set
            {
                textBox1.Text = ((Program83PlusProjectData)value).OnCalcName;
            }
        }
    }
}
