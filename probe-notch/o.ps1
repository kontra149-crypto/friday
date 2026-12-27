$ProgressPreference='SilentlyContinue'
$cli="$env:RUNNER_TEMP\windhawk\windhawk-cli.exe"
$tag=(Invoke-RestMethod https://api.github.com/repos/kontra149-crypto/friday/releases/latest).tag_name.Substring(1)
Invoke-WebRequest "https://github.com/kontra149-crypto/friday/releases/download/v$tag/FRIDAY-Setup-$tag.exe" -OutFile f.exe
Start-Process .\f.exe '/S' -Wait
Add-Type @"
using System;using System.Text;using System.Threading;using System.Runtime.InteropServices;using System.Collections.Generic;
public class W{delegate bool E(IntPtr h,IntPtr l);[DllImport("user32.dll")]static extern bool EnumWindows(E e,IntPtr l);[DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);[DllImport("user32.dll")]public static extern bool IsWindowVisible(IntPtr h);[DllImport("user32.dll")]public static extern bool IsIconic(IntPtr h);[DllImport("user32.dll")]public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr h,StringBuilder s,int n);[DllImport("user32.dll")]static extern bool GetWindowRect(IntPtr h,out R r);[DllImport("user32.dll")]static extern int GetWindowLong(IntPtr h,int i);[DllImport("dwmapi.dll")]static extern int DwmGetWindowAttribute(IntPtr h,int a,out int v,int s);
[DllImport("kernel32.dll",CharSet=CharSet.Unicode)]static extern IntPtr LoadLibrary(string s);
public struct R{public int a,b,c,d;}
public static IntPtr Find(uint[] pids){IntPtr best=IntPtr.Zero;EnumWindows((h,l)=>{uint p;GetWindowThreadProcessId(h,out p);var s=new StringBuilder(99);GetClassName(h,s,99);R r;GetWindowRect(h,out r);if(Array.IndexOf(pids,p)>=0&&s.ToString()=="Chrome_WidgetWin_1"&&r.c-r.a>=280&&r.d-r.b>=320){best=h;return false;}return true;},IntPtr.Zero);return best;}
public static List<string> log=new List<string>();static volatile bool an;static Thread t;
static string Stand(IntPtr h){int c=0;DwmGetWindowAttribute(h,14,out c,4);R r;GetWindowRect(h,out r);int g=0,k=0;EnumWindows((w,l)=>{var s=new StringBuilder(30);GetClassName(w,s,30);if(IsWindowVisible(w)){if(s.ToString()=="Static")g++;R q;GetWindowRect(w,out q);if(s.ToString()=="Chrome_WidgetWin_1"&&q.c-q.a>=280)k++;}return true;},IntPtr.Zero);
return "sichtbar="+IsWindowVisible(h)+" cloak="+c+" iconic="+IsIconic(h)+" stil="+GetWindowLong(h,-16).ToString("x")+" ex="+GetWindowLong(h,-20).ToString("x")+" fenster="+k+" geister="+g+" vorn="+(GetForegroundWindow()==h)+" rect="+r.a+","+r.b+","+r.c+","+r.d;}
public static void Start(IntPtr h){log.Clear();an=true;var u=System.Diagnostics.Stopwatch.StartNew();t=new Thread(()=>{string v="";while(an){var s=Stand(h);if(s!=v){log.Add(u.ElapsedMilliseconds+" ms "+s);v=s;}Thread.Sleep(5);}});t.Start();}
public static string Stop(){an=false;t.Join();return string.Join("\n",log.ToArray());}}
"@
function pids{[uint32[]]@(Get-Process FRIDAY -EA 0 | % Id)}
$exe=(Get-ChildItem "$env:LOCALAPPDATA\Programs" -Recurse -Filter FRIDAY.exe | select -First 1).FullName;"EXE $exe $tag"
$arg='--ignore-gpu-blocklist --enable-unsafe-swiftshader'
$buf=New-Object byte[] 65536
function leer($s){$e=(Get-Date).AddSeconds($s);while((Get-Date) -lt $e){if(!$script:rt){$script:rt=$script:p.ReadAsync($buf,0,65536)};if($script:rt.Wait(50)){$script:rt=$null}}}
function los{Start-Process $exe -ArgumentList $arg -WorkingDirectory $env:TEMP;$script:rt=$null
 $script:p=$null;for($i=0;$i -lt 60 -and !$script:p;$i++){Start-Sleep 1;$q=New-Object IO.Pipes.NamedPipeClientStream '.','friday-notch','InOut','Asynchronous';try{$q.Connect(500);$script:p=$q}catch{$q.Dispose()}}
 leer 14;$script:h=[W]::Find((pids));"FENSTER $h"}
$res=(Split-Path $exe)+'\resources'
npx --yes @electron/asar extract "$res\app.asar" "$res\app";Rename-Item "$res\app.asar" alt.asar
Copy-Item backend\friday\* "$res\backend\friday\" -Recurse -Force
$fehler=0
function pruefe($n,$ok){if($ok){"OK     $n"}else{"FEHLER $n";$script:fehler++}}
function sage($t){$x=[Text.Encoding]::UTF8.GetBytes('{"op":"befehl","text":"'+$t+'"}'+"`n");$script:p.Write($x,0,$x.Length);$script:p.Flush()}
function verbinde{$script:rt=$null;$script:p=$null;for($i=0;$i -lt 20 -and !$script:p;$i++){$q=New-Object IO.Pipes.NamedPipeClientStream '.','friday-notch','InOut','Asynchronous';try{$q.Connect(500);$script:p=$q}catch{$q.Dispose();Start-Sleep 1}}}

$k=Add-Type -PassThru -Name T -Namespace X -MemberDefinition '[DllImport("user32.dll",CharSet=CharSet.Unicode)]public static extern int GetWindowText(System.IntPtr h,System.Text.StringBuilder s,int n);'
function vorn{$b=New-Object Text.StringBuilder 300;[void]$k::GetWindowText([W]::GetForegroundWindow(),$b,300);$b.ToString()}
$z='';$script:rt=$null
function pumpe{if(!$script:rt){$script:rt=$script:p.ReadAsync($buf,0,65536)};if($script:rt.Wait(60)){$script:z+=[Text.Encoding]::UTF8.GetString($buf,0,$script:rt.Result);$script:rt=$null}}
function letzter{$l=@($script:z -split "`n"|?{$_ -like '*"stand"*'});if($l.Count){try{($l[-1]|ConvertFrom-Json).text}catch{'?'}}}
mkdir 'D:\Ablage\3D\Modelle','D:\Ablage\Tief\a\b\c\Zielordner','C:\Projekte\Mein Test' -Force|Out-Null;'x'|Set-Content 'D:\Ablage\3D\Notizzettel.txt'
Get-PSDrive -PSProvider FileSystem|%{"LAUFWERK $($_.Name) $($_.Root)"}
los;Start-Process notepad;Start-Sleep 3
function frag($t,$titel,$sek=20){$script:z='';sage ($t.Replace('\','\\'));$t0=Get-Date;$wann=$null
 while(((Get-Date)-$t0).TotalSeconds -lt $sek){pumpe;if(!$wann -and $titel -and (vorn) -like "*$titel*"){$wann=((Get-Date)-$t0).TotalSeconds};if((letzter) -match 'offen|finde|markiert|suche weiter|Fenster|gibt es|schief|kenne' -and ($wann -or !$titel -or ((Get-Date)-$t0).TotalSeconds -gt 12)){break}}
 pruefe "$t  =>  vorn nach $([math]::Round($wann,1)) s, Antwort nach $([math]::Round(((Get-Date)-$t0).TotalSeconds,1)) s: $(letzter) | vorn: $(vorn)" ((vorn) -like "*$titel*")
 [void](New-Object -ComObject WScript.Shell).AppActivate((Get-Process notepad)[0].Id);for($i=0;$i -lt 20;$i++){pumpe}}
frag 'Oeffne Laufwerk D und suche den Ordner 3d' '3D'
frag 'Oeffne Laufwerk D' '(D:)'
frag 'Oeffne Laufwerk C' '(C:)'
frag 'Oeffne den Ordner Zielordner' 'Zielordner'
frag 'Oeffne den Ordner Mein Test' 'Mein Test'
frag 'Oeffne C:\Projekte' 'Projekte'
frag 'Oeffne den Ordner Dokumente' 'Documents'
frag 'Oeffne die Datei Notizzettel' 'Notizzettel'
frag 'Suche die Datei Notizzettel' '3D'
frag 'Oeffne den Ordner 3D' '3D'
frag 'Oeffne den Ordner Quatschkram' '' 90;for($i=0;$i -lt 900;$i++){pumpe;if((letzter) -like '*gibt es keinen*'){break}};"SPAETER $(letzter)"
frag 'Oeffne Laufwerk X' ''
Get-Process FRIDAY,notepad -EA 0|Stop-Process -Force
"CODE $fehler";exit 0
