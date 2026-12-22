; Mikrostock Explorer — Explorer plugin registration hooks (per-user install).
!macro customInstall
  DetailPrint "Registering Explorer plugin (Tag/Label)..."
  nsExec::ExecToLog 'powershell -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\app.asar.unpacked\electron\plugin\install-plugin.ps1" -AppExe "$INSTDIR\Mikrostock Explorer.exe"'
!macroend

!macro customUnInstall
  DetailPrint "Removing Explorer plugin (Tag/Label)..."
  nsExec::ExecToLog 'powershell -NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\app.asar.unpacked\electron\plugin\uninstall-plugin.ps1"'
!macroend
