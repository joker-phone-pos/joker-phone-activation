Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"

!define APPNAME "Joker Phone Activation"
!define APPNAMEAR "التفعيل - الجوكر فون"
!define VERSION "1.0.3"
!define PUBLISHER "Joker Phone"
!define EXENAME "Joker Phone Activation.exe"

Name "${APPNAMEAR}"
OutFile "Joker-Phone-Activation-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\Joker Phone Activation"
InstallDirRegKey HKCU "Software\JokerPhone\Activation" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma
Icon "app\build\icon.ico"
UninstallIcon "app\build\icon.ico"

!define MUI_ICON "app\build\icon.ico"
!define MUI_UNICON "app\build\icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXENAME}"
!define MUI_FINISHPAGE_RUN_TEXT "افتح برنامج التفعيل"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Arabic"
!insertmacro MUI_LANGUAGE "English"

Section "Install"
  SetOutPath "$INSTDIR"
  File /r "app\dist\win-unpacked\*.*"
  CreateDirectory "$SMPROGRAMS\Joker Phone"
  CreateShortCut "$SMPROGRAMS\Joker Phone\${APPNAMEAR}.lnk" "$INSTDIR\${EXENAME}" "" "$INSTDIR\${EXENAME}" 0
  CreateShortCut "$DESKTOP\${APPNAMEAR}.lnk" "$INSTDIR\${EXENAME}" "" "$INSTDIR\${EXENAME}" 0
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\JokerPhone\Activation" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JokerPhoneActivation" "DisplayName" "${APPNAMEAR}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JokerPhoneActivation" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JokerPhoneActivation" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JokerPhoneActivation" "DisplayIcon" "$INSTDIR\${EXENAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JokerPhoneActivation" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JokerPhoneActivation" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JokerPhoneActivation" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JokerPhoneActivation" "EstimatedSize" "$0"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\${APPNAMEAR}.lnk"
  Delete "$SMPROGRAMS\Joker Phone\${APPNAMEAR}.lnk"
  RMDir "$SMPROGRAMS\Joker Phone"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\JokerPhoneActivation"
  DeleteRegKey HKCU "Software\JokerPhone\Activation"
SectionEnd
