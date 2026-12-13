# Runs a command line (base64, UTF-8) on a separate Windows desktop, so its
# windows never cover the ones of the user or take the focus.
param([Parameter(Mandatory)][string]$CommandLine)
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Threading;

public static class HiddenDesktop {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct StartupInfo {
    public int cb;
    public string reserved, desktop, title;
    public int x, y, width, height, charsX, charsY, fill, flags;
    public short show, reserved2Size;
    public IntPtr reserved2, stdIn, stdOut, stdErr;
  }

  [StructLayout(LayoutKind.Sequential)]
  struct ProcessInfo {
    public IntPtr process, thread;
    public int processId, threadId;
  }

  [StructLayout(LayoutKind.Sequential)]
  struct JobLimits {
    public long processTime, jobTime;
    public uint flags;
    public UIntPtr minWorkingSet, maxWorkingSet;
    public uint activeProcesses;
    public UIntPtr affinity;
    public uint priority, scheduling;
    public ulong io1, io2, io3, io4, io5, io6;
    public UIntPtr processMemory, jobMemory, peakProcess, peakJob;
  }

  const uint GenericAll = 0x10000000;
  const uint CreateSuspended = 0x4;
  const uint KillOnJobClose = 0x2000;
  const int ExtendedLimits = 9;

  [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern IntPtr CreateDesktopW(string name, IntPtr device, IntPtr mode,
    uint flags, uint access, IntPtr security);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool CreateProcessW(string app, string commandLine,
    IntPtr processSecurity, IntPtr threadSecurity, bool inherit, uint flags,
    IntPtr env, string dir, ref StartupInfo startup, out ProcessInfo info);
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern IntPtr CreateJobObjectW(IntPtr security, IntPtr name);
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool SetInformationJobObject(IntPtr job, int type,
    ref JobLimits limits, int size);
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport("kernel32.dll")]
  static extern uint ResumeThread(IntPtr thread);
  [DllImport("kernel32.dll")]
  static extern uint WaitForSingleObject(IntPtr handle, uint ms);
  [DllImport("kernel32.dll")]
  static extern bool TerminateProcess(IntPtr process, uint code);

  static void Check(bool ok) {
    if (!ok) throw new Win32Exception(Marshal.GetLastWin32Error());
  }

  public static void Run(string commandLine) {
    const string name = "cheat-menu-tests";
    Check(CreateDesktopW(name, IntPtr.Zero, IntPtr.Zero, 0, GenericAll,
      IntPtr.Zero) != IntPtr.Zero);

    // nobody would notice a game left behind on a desktop that is not visible,
    // so it must not outlive this process
    IntPtr job = CreateJobObjectW(IntPtr.Zero, IntPtr.Zero);
    Check(job != IntPtr.Zero);
    var limits = new JobLimits { flags = KillOnJobClose };
    Check(SetInformationJobObject(job, ExtendedLimits, ref limits,
      Marshal.SizeOf(limits)));

    var startup = new StartupInfo { desktop = name };
    startup.cb = Marshal.SizeOf(startup);
    ProcessInfo info;
    Check(CreateProcessW(null, commandLine, IntPtr.Zero, IntPtr.Zero, false,
      CreateSuspended, IntPtr.Zero, null, ref startup, out info));
    if (!AssignProcessToJobObject(job, info.process)) {
      int error = Marshal.GetLastWin32Error();
      TerminateProcess(info.process, 1);
      throw new Win32Exception(error);
    }
    ResumeThread(info.thread);

    // stdin ends when the test run is gone, also after a crash or Ctrl+C
    var watcher = new Thread(() => {
      var input = Console.OpenStandardInput();
      while (input.Read(new byte[1], 0, 1) > 0) { }
      Environment.Exit(1);
    });
    watcher.IsBackground = true;
    watcher.Start();
    WaitForSingleObject(info.process, 0xFFFFFFFF);
  }
}
'@

$bytes = [Convert]::FromBase64String($CommandLine)
[HiddenDesktop]::Run([Text.Encoding]::UTF8.GetString($bytes))
