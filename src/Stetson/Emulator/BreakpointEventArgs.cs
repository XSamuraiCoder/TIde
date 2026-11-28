/*
 * Created by SharpDevelop.
 * User: 65949
 * Date: 5/4/2011
 * Time: 10:57 AM
 * 
 * To change this template use Tools | Options | Coding | Edit Standard Headers.
 */
using System;

namespace Stetson.Emulator
{
	/// <summary>
	/// Description of BreakpointEventArgs.
	/// </summary>
	public class BreakpointEventArgs : EventArgs
	{
		public ushort Address { get; set; }
		
		public BreakpointEventArgs(ushort Address)
		{
			this.Address = Address;
		}
	}
}
