/*
 * Created by SharpDevelop.
 * User: 65949
 * Date: 12/7/2010
 * Time: 2:04 PM
 * 
 * To change this template use Tools | Options | Coding | Edit Standard Headers.
 */
using System;
using System.Collections.Generic;

namespace DCS7GUI
{
    public interface IGUIContainer
    {
        List<IDCSGUI> Controls { get; set; }
        int deltaX { get; }
        int deltaY { get; }
    }
}
