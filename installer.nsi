Unicode true
Name "Framea"
OutFile "dist\Framea-0.3.0-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Framea"
RequestExecutionLevel user
Icon "build\icon.ico"
UninstallIcon "build\icon.ico"
SetCompressor zlib
!include "MUI2.nsh"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"
!define UninstallKey "Software\Microsoft\Windows\CurrentVersion\Uninstall\Framea"
Section
  SetOutPath "$INSTDIR"
  File /r "build\installer\Framea\*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortCut "$SMPROGRAMS\Framea.lnk" "$INSTDIR\Framea.exe"
  WriteRegStr HKCU "${UninstallKey}" "DisplayName" "Framea"
  WriteRegStr HKCU "${UninstallKey}" "DisplayVersion" "0.3.0"
  WriteRegStr HKCU "${UninstallKey}" "DisplayIcon" "$INSTDIR\Framea.exe"
  WriteRegStr HKCU "${UninstallKey}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$SMPROGRAMS\Framea.lnk"
  DeleteRegKey HKCU "${UninstallKey}"
  !include "build\uninstall.nsh"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
