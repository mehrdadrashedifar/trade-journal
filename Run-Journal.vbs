Set WshShell = CreateObject("WScript.Shell")

' Start the standalone server completely hidden (no terminal window)
WshShell.Run "powershell -NoProfile -WindowStyle Hidden -File ""D:\projects\local-trade-journal\run-server.ps1""", 0, False

' Wait for the server to come up, then open the browser
WScript.Sleep 3000
WshShell.Run "cmd /c start http://localhost:3100", 0, False