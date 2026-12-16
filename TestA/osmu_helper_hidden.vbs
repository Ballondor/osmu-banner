' osmu_helper_hidden.vbs - starts osmu_helper.ps1 without a window (used by osmu-helper:// link)
Set fso = CreateObject("Scripting.FileSystemObject")
d = fso.GetParentFolderName(WScript.ScriptFullName)
cmd = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & d & "\osmu_helper.ps1"" -Quiet"
CreateObject("WScript.Shell").Run cmd, 0, False
