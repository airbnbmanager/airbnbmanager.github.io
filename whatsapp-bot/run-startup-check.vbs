Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
botDir = fso.GetParentFolderName(WScript.ScriptFullName)
nodeExe = "node"
If fso.FileExists("C:\Program Files\nodejs\node.exe") Then
  nodeExe = """C:\Program Files\nodejs\node.exe"""
End If
shell.CurrentDirectory = botDir
shell.Run nodeExe & " """ & botDir & "\laptop-startup-check.js""", 0, False
