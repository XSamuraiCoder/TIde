/*
 * Created by SharpDevelop.
 * User: 65949
 * Date: 5/12/2011
 * Time: 8:12 AM
 * 
 * To change this template use Tools | Options | Coding | Edit Standard Headers.
 */
namespace Stetson
{
	partial class MainForm
	{
		/// <summary>
		/// Designer variable used to keep track of non-visual components.
		/// </summary>
		private System.ComponentModel.IContainer components = null;
		
		/// <summary>
		/// Disposes resources used by the form.
		/// </summary>
		/// <param name="disposing">true if managed resources should be disposed; otherwise, false.</param>
		protected override void Dispose(bool disposing)
		{
			if (disposing) {
				if (components != null) {
					components.Dispose();
				}
			}
			base.Dispose(disposing);
		}
		
		/// <summary>
		/// This method is required for Windows Forms designer support.
		/// Do not change the method contents inside the source code editor. The Forms designer might
		/// not be able to load this method if it was changed manually.
		/// </summary>
		private void InitializeComponent()
		{
			this.menuStrip1 = new System.Windows.Forms.MenuStrip();
			this.fileToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.importFileToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.saveStateToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.exitToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.emulationToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.memoryViewToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.goToAddressToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.disassemblyToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.goToAddressToolStripMenuItem1 = new System.Windows.Forms.ToolStripMenuItem();
			this.pauseEmulationToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.debugToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.stepToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.stepOverToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.toggleBreakpointToolStripMenuItem = new System.Windows.Forms.ToolStripMenuItem();
			this.statusStrip1 = new System.Windows.Forms.StatusStrip();
			this.toolStripStatusLabel1 = new System.Windows.Forms.ToolStripStatusLabel();
			this.menuStrip1.SuspendLayout();
			this.statusStrip1.SuspendLayout();
			this.SuspendLayout();
			// 
			// menuStrip1
			// 
			this.menuStrip1.Items.AddRange(new System.Windows.Forms.ToolStripItem[] {
									this.fileToolStripMenuItem,
									this.emulationToolStripMenuItem,
									this.debugToolStripMenuItem});
			this.menuStrip1.Location = new System.Drawing.Point(0, 0);
			this.menuStrip1.Name = "menuStrip1";
			this.menuStrip1.Size = new System.Drawing.Size(878, 24);
			this.menuStrip1.TabIndex = 1;
			this.menuStrip1.Text = "menuStrip1";
			// 
			// fileToolStripMenuItem
			// 
			this.fileToolStripMenuItem.DropDownItems.AddRange(new System.Windows.Forms.ToolStripItem[] {
									this.importFileToolStripMenuItem,
									this.saveStateToolStripMenuItem,
									this.exitToolStripMenuItem});
			this.fileToolStripMenuItem.Name = "fileToolStripMenuItem";
			this.fileToolStripMenuItem.Size = new System.Drawing.Size(35, 20);
			this.fileToolStripMenuItem.Text = "File";
			// 
			// importFileToolStripMenuItem
			// 
			this.importFileToolStripMenuItem.Name = "importFileToolStripMenuItem";
			this.importFileToolStripMenuItem.Size = new System.Drawing.Size(127, 22);
			this.importFileToolStripMenuItem.Text = "Import File";
			// 
			// saveStateToolStripMenuItem
			// 
			this.saveStateToolStripMenuItem.Name = "saveStateToolStripMenuItem";
			this.saveStateToolStripMenuItem.Size = new System.Drawing.Size(127, 22);
			this.saveStateToolStripMenuItem.Text = "Save State";
			// 
			// exitToolStripMenuItem
			// 
			this.exitToolStripMenuItem.Name = "exitToolStripMenuItem";
			this.exitToolStripMenuItem.Size = new System.Drawing.Size(127, 22);
			this.exitToolStripMenuItem.Text = "Exit";
			// 
			// emulationToolStripMenuItem
			// 
			this.emulationToolStripMenuItem.DropDownItems.AddRange(new System.Windows.Forms.ToolStripItem[] {
									this.memoryViewToolStripMenuItem,
									this.disassemblyToolStripMenuItem,
									this.pauseEmulationToolStripMenuItem});
			this.emulationToolStripMenuItem.Name = "emulationToolStripMenuItem";
			this.emulationToolStripMenuItem.Size = new System.Drawing.Size(65, 20);
			this.emulationToolStripMenuItem.Text = "Emulation";
			// 
			// memoryViewToolStripMenuItem
			// 
			this.memoryViewToolStripMenuItem.DropDownItems.AddRange(new System.Windows.Forms.ToolStripItem[] {
									this.goToAddressToolStripMenuItem});
			this.memoryViewToolStripMenuItem.Name = "memoryViewToolStripMenuItem";
			this.memoryViewToolStripMenuItem.Size = new System.Drawing.Size(171, 22);
			this.memoryViewToolStripMenuItem.Text = "Memory View";
			// 
			// goToAddressToolStripMenuItem
			// 
			this.goToAddressToolStripMenuItem.Name = "goToAddressToolStripMenuItem";
			this.goToAddressToolStripMenuItem.ShortcutKeyDisplayString = "Ctrl+G";
			this.goToAddressToolStripMenuItem.Size = new System.Drawing.Size(180, 22);
			this.goToAddressToolStripMenuItem.Text = "Go to address";
			// 
			// disassemblyToolStripMenuItem
			// 
			this.disassemblyToolStripMenuItem.DropDownItems.AddRange(new System.Windows.Forms.ToolStripItem[] {
									this.goToAddressToolStripMenuItem1});
			this.disassemblyToolStripMenuItem.Name = "disassemblyToolStripMenuItem";
			this.disassemblyToolStripMenuItem.Size = new System.Drawing.Size(171, 22);
			this.disassemblyToolStripMenuItem.Text = "Disassembly";
			// 
			// goToAddressToolStripMenuItem1
			// 
			this.goToAddressToolStripMenuItem1.Name = "goToAddressToolStripMenuItem1";
			this.goToAddressToolStripMenuItem1.ShortcutKeyDisplayString = "Ctrl+G";
			this.goToAddressToolStripMenuItem1.Size = new System.Drawing.Size(180, 22);
			this.goToAddressToolStripMenuItem1.Text = "Go to address";
			// 
			// pauseEmulationToolStripMenuItem
			// 
			this.pauseEmulationToolStripMenuItem.Name = "pauseEmulationToolStripMenuItem";
			this.pauseEmulationToolStripMenuItem.ShortcutKeyDisplayString = "F10";
			this.pauseEmulationToolStripMenuItem.Size = new System.Drawing.Size(171, 22);
			this.pauseEmulationToolStripMenuItem.Text = "Pause Emulation";
			this.pauseEmulationToolStripMenuItem.Click += new System.EventHandler(this.PauseEmulationToolStripMenuItemClick);
			// 
			// debugToolStripMenuItem
			// 
			this.debugToolStripMenuItem.DropDownItems.AddRange(new System.Windows.Forms.ToolStripItem[] {
									this.stepToolStripMenuItem,
									this.stepOverToolStripMenuItem,
									this.toggleBreakpointToolStripMenuItem});
			this.debugToolStripMenuItem.Name = "debugToolStripMenuItem";
			this.debugToolStripMenuItem.Size = new System.Drawing.Size(50, 20);
			this.debugToolStripMenuItem.Text = "Debug";
			// 
			// stepToolStripMenuItem
			// 
			this.stepToolStripMenuItem.Name = "stepToolStripMenuItem";
			this.stepToolStripMenuItem.Size = new System.Drawing.Size(160, 22);
			this.stepToolStripMenuItem.Text = "Step";
			this.stepToolStripMenuItem.Click += new System.EventHandler(this.StepToolStripMenuItemClick);
			// 
			// stepOverToolStripMenuItem
			// 
			this.stepOverToolStripMenuItem.Name = "stepOverToolStripMenuItem";
			this.stepOverToolStripMenuItem.Size = new System.Drawing.Size(160, 22);
			this.stepOverToolStripMenuItem.Text = "Step Over";
			// 
			// toggleBreakpointToolStripMenuItem
			// 
			this.toggleBreakpointToolStripMenuItem.Name = "toggleBreakpointToolStripMenuItem";
			this.toggleBreakpointToolStripMenuItem.Size = new System.Drawing.Size(160, 22);
			this.toggleBreakpointToolStripMenuItem.Text = "Toggle Breakpoint";
			// 
			// statusStrip1
			// 
			this.statusStrip1.Items.AddRange(new System.Windows.Forms.ToolStripItem[] {
									this.toolStripStatusLabel1});
			this.statusStrip1.Location = new System.Drawing.Point(0, 591);
			this.statusStrip1.Name = "statusStrip1";
			this.statusStrip1.Size = new System.Drawing.Size(878, 22);
			this.statusStrip1.TabIndex = 2;
			this.statusStrip1.Text = "statusStrip1";
			// 
			// toolStripStatusLabel1
			// 
			this.toolStripStatusLabel1.Name = "toolStripStatusLabel1";
			this.toolStripStatusLabel1.Size = new System.Drawing.Size(42, 17);
			this.toolStripStatusLabel1.Text = "Loaded";
			// 
			// MainForm
			// 
			this.AutoScaleDimensions = new System.Drawing.SizeF(6F, 13F);
			this.AutoScaleMode = System.Windows.Forms.AutoScaleMode.Font;
			this.ClientSize = new System.Drawing.Size(878, 613);
			this.Controls.Add(this.statusStrip1);
			this.Controls.Add(this.menuStrip1);
			this.IsMdiContainer = true;
			this.MainMenuStrip = this.menuStrip1;
			this.Name = "MainForm";
			this.Text = "Debugger";
			this.menuStrip1.ResumeLayout(false);
			this.menuStrip1.PerformLayout();
			this.statusStrip1.ResumeLayout(false);
			this.statusStrip1.PerformLayout();
			this.ResumeLayout(false);
			this.PerformLayout();
		}
		private System.Windows.Forms.ToolStripMenuItem pauseEmulationToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem goToAddressToolStripMenuItem1;
		private System.Windows.Forms.ToolStripMenuItem disassemblyToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem goToAddressToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem memoryViewToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem emulationToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem toggleBreakpointToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem stepOverToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem stepToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem debugToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem exitToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem saveStateToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem importFileToolStripMenuItem;
		private System.Windows.Forms.ToolStripMenuItem fileToolStripMenuItem;
		private System.Windows.Forms.ToolStripStatusLabel toolStripStatusLabel1;
		private System.Windows.Forms.StatusStrip statusStrip1;
		private System.Windows.Forms.MenuStrip menuStrip1;
	}
}
