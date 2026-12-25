# Installiert die frisch gebaute Fassung still, startet sie und prüft Fenster, Backend und das Verschieben mit echter Maus.
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force probe | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public class W {
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Re, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
"@
[void][W]::SetProcessDPIAware()
function Bild($name) { try {
  $b = [System.Windows.Forms.SystemInformation]::VirtualScreen; $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size); $i.Save("$PWD\probe\$name.png")
} catch { "Kein Bild: $_" } }
$setup = Get-Item installer\fertig\FRIDAY-Setup-*.exe | Where-Object Name -notlike '*blockmap*' | Select-Object -First 1
"Installiere $($setup.Name)"
$p = Start-Process $setup.FullName '/S' -PassThru -Wait
if ($p.ExitCode -ne 0) { throw "Installer endet mit $($p.ExitCode)" }
$exe = Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter FRIDAY.exe | Select-Object -First 1
if (-not $exe) { throw 'FRIDAY.exe fehlt nach der Installation' }
"Installiert: $($exe.FullName) $($exe.VersionInfo.ProductVersion)"
# Das Porträt muss in der gebauten EXE, im Deinstallierer und in den Verknüpfungen stecken
Add-Type @"
using System; using System.Text; using System.Drawing; using System.Runtime.InteropServices;
public class I {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern uint PrivateExtractIcons(string f, int i, int cx, int cy, IntPtr[] h, uint[] id, uint n, uint fl);
  public static Bitmap Hole(string f, int g) { var h = new IntPtr[1]; var id = new uint[1]; if (PrivateExtractIcons(f, 0, g, g, h, id, 1, 0) < 1 || h[0] == IntPtr.Zero) throw new Exception("Kein Symbol in " + f); return Icon.FromHandle(h[0]).ToBitmap(); }
  public static double Abstand(Bitmap a, Bitmap b) { double s = 0; for (int y = 0; y < a.Height; y++) for (int x = 0; x < a.Width; x++) { Color p = a.GetPixel(x, y), q = b.GetPixel(x, y); s += Math.Abs(p.A - q.A) + (p.A * Math.Abs(p.R - q.R) + p.A * Math.Abs(p.G - q.G) + p.A * Math.Abs(p.B - q.B)) / 255.0; } return s / (4.0 * a.Width * a.Height); }
}
"@ -ReferencedAssemblies System.Drawing
$vorlage = (Resolve-Path app\friday.ico).Path
$weg = Get-ChildItem $exe.DirectoryName -Filter 'Uninstall*.exe' | Select-Object -First 1
foreach ($d in $setup.FullName, $exe.FullName, $weg.FullName) { foreach ($g in 16, 24, 32, 48, 256) {
  $b = [I]::Hole($d, $g); $u = [I]::Abstand($b, [I]::Hole($vorlage, $g)); "Symbol $(Split-Path $d -Leaf) ${g}px, Abweichung $([Math]::Round($u, 3))"
  $b.Save("$PWD\probe\symbol-$([IO.Path]::GetFileNameWithoutExtension($d))-$g.png"); if ($u -gt 1) { throw "Falsches Symbol in $d bei $g Pixeln" }
} }
$sh = New-Object -ComObject WScript.Shell
foreach ($l in "$([Environment]::GetFolderPath('Desktop'))\FRIDAY.lnk", "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\FRIDAY.lnk") {
  if (-not (Test-Path $l)) { throw "Verknüpfung fehlt: $l" }; $v = $sh.CreateShortcut($l); "Verknüpfung $(Split-Path $l -Leaf): Ziel $($v.TargetPath), Symbol $($v.IconLocation)"
  if ($v.TargetPath -ne $exe.FullName) { throw 'Die Verknüpfung zeigt auf ein anderes Programm' }
}
Start-Process $exe.FullName -WorkingDirectory $env:TEMP '--ignore-gpu-blocklist --enable-unsafe-swiftshader'
$h = [IntPtr]::Zero
foreach ($n in 1..60) { Start-Sleep 1; $f = Get-Process FRIDAY -ErrorAction SilentlyContinue | Where-Object MainWindowHandle -ne 0 | Select-Object -First 1; if ($f) { $h = $f.MainWindowHandle; break } }
if ($h -eq [IntPtr]::Zero) { Bild 'kein-fenster'; throw 'Kein Fenster nach 60 Sekunden' }
Start-Sleep 30
Bild 'gestartet'
$log = "$env:APPDATA\friday-pearl-studio\backend.log"
if (Test-Path $log) { Get-Content $log | Tee-Object probe\backend.log }
$py = Get-CimInstance Win32_Process -Filter "Name='python.exe'" | Where-Object CommandLine -like '*friday.server*'
if (-not $py) { throw 'Das Backend läuft nicht' }
if (-not (Test-Path "$env:LOCALAPPDATA\FRIDAY\friday.db")) { throw 'Die Datenbank wurde nicht angelegt' }
'Backend läuft'
$r = New-Object W+R; [void][W]::GetWindowRect($h, [ref]$r); "Vorher $($r.L),$($r.T) $($r.Re-$r.L)x$($r.B-$r.T)"
[void][W]::SetForegroundWindow($h)
$x = $r.L + 260; $y = $r.T + 12
[void][W]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 600; [W]::mouse_event(2, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 400
foreach ($n in 1..12) { [void][W]::SetCursorPos($x + 5 * $n, $y + 4 * $n); [W]::mouse_event(1, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 200 }
Start-Sleep 2; [W]::mouse_event(4, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep 4
$q = New-Object W+R; [void][W]::GetWindowRect($h, [ref]$q); "Nachher $($q.L),$($q.T) $($q.Re-$q.L)x$($q.B-$q.T)"
Bild 'verschoben'
if ([Math]::Abs($q.L - $r.L - 60) -gt 3 -or [Math]::Abs($q.T - $r.T - 48) -gt 3) { throw 'Das Fenster ließ sich nicht um 60,48 verschieben' }
if (($q.Re - $q.L) -ne ($r.Re - $r.L)) { throw 'Das Fenster hat beim Verschieben seine Größe geändert' }
'Verschieben geht'
Stop-Process -Name FRIDAY -Force -ErrorAction SilentlyContinue
# Temperaturen: denselben Weg gehen wie der Knopf „Einrichten“. Hängt am Netz und an fremden Paketen, deshalb nur ein Hinweis, kein Abbruch.
try {
  node installer/sensoren-probe.cjs
  if ($LASTEXITCODE) { '::warning::Einrichten der Temperaturen hat auf dem Prüfrechner nicht geklappt' }
  Get-Process LibreHardwareMonitor -ErrorAction SilentlyContinue | Select-Object Id, Path | Format-List
  Get-NetTCPConnection -LocalPort 8085 -State Listen -ErrorAction SilentlyContinue | Format-Table LocalAddress, LocalPort
} catch { "::warning::$_" } finally { Stop-Process -Name LibreHardwareMonitor -Force -ErrorAction SilentlyContinue; $global:LASTEXITCODE = 0 }
