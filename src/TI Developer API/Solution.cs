using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using tiDE.API.Utility;

namespace tiDE.API
{
    [Serializable]
    public class Solution
    {
        public string Name;
        public List<Project> Projects;
        public List<string> OpenFiles;
        public string FocusedFile;
        public string Language { get; set; }

        public Solution(string Name)
        {
            this.Name = Name;
            this.OpenFiles = new List<string>();
            this.Projects = new List<Project>();
        }
    }
}
