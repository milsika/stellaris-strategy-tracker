; Stellaris Strategy Tracker setup, for the current user only, no administrator prompt. Up to version 1.6 the folders, the registry key and the exe carried the earlier name, Save Atlas:
; such a version is taken away here, and its records stay where they are (the program copies them over at its first start).
; The program itself starts a newer setup with /S /UPDATE (app/Fresh.cs): it then waits until the program has closed, leaves out shortcuts the player took away, and starts the program again, whatever came of it.
; Build: makensis -INPUTCHARSET UTF8 -DVERSION=1.13.0 -DBIN=<folder with StellarisStrategyTracker.exe> -DOUT=<setup.exe> [-DURL=<page of the program>] setup.nsi
Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 32
ManifestDPIAware true
!include MUI2.nsh
!include LogicLib.nsh
!include FileFunc.nsh
!include x64.nsh

!define EN "Stellaris Strategy Tracker"
!define KO "스텔라리스 전략 분석기"
!define WAS "세이브 아틀라스" ; the name up to version 0.7
!define MAKER "Milsika"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Stellaris Strategy Tracker"
!define KEY16 "Software\Microsoft\Windows\CurrentVersion\Uninstall\Save Atlas" ; version 0.6 to 1.6
!define OLD "Software\Microsoft\Windows\CurrentVersion\Uninstall\8cb0257f-cc4d-5c31-91cb-5b0ae5d2fdaa" ; version 0.3 to 0.5
!define HOST "StellarisStrategyTracker.exe"
!define HOST16 "SaveAtlas.exe"
Name "$(T_NAME)"
Caption "$(T_NAME) ${VERSION}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Stellaris Strategy Tracker"
InstallDirRegKey HKCU "${KEY}" "InstallLocation"
RequestExecutionLevel user
BrandingText " "
ShowInstDetails nevershow
ShowUninstDetails nevershow
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1033 "ProductName" "${EN}"
VIAddVersionKey /LANG=1033 "FileDescription" "${EN} Setup"
VIAddVersionKey /LANG=1033 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1033 "CompanyName" "${MAKER}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "© 2026 ${MAKER}"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "installerSidebar.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "uninstallerSidebar.bmp"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "$(T_NAME) ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME)"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "$(T_DONE)"
!define MUI_FINISHPAGE_TEXT "$(T_DONETEXT)"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${HOST}"
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
; the first language is the one for a Windows in any language not listed here
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Korean"
!include "lang.nsh" ; the other languages, written by make.py from lang/*_host.json

LangString T_NAME ${LANG_ENGLISH} "${EN}"
LangString T_NAME ${LANG_KOREAN} "${KO}"
LangString T_WELCOME ${LANG_ENGLISH} "This program shows Stellaris saves as maps, tables and AI prompts.$\r$\n$\r$\nAn earlier version is removed automatically before the new one is installed. The records you have collected so far are kept.$\r$\n$\r$\nPress [Next] to continue."
LangString T_WELCOME ${LANG_KOREAN} "스텔라리스 세이브를 지도와 표, AI 프롬프트로 보여 주는 프로그램입니다.$\r$\n$\r$\n이전 판이 있으면 자동으로 지우고 새 판을 설치합니다. 지금까지 쌓은 기록은 그대로 이어집니다.$\r$\n$\r$\n[다음]을 눌러 계속하세요."
LangString T_DONE ${LANG_ENGLISH} "Setup is complete"
LangString T_DONE ${LANG_KOREAN} "설치를 마쳤습니다"
LangString T_DONETEXT ${LANG_ENGLISH} "Start it with [${EN}] on the desktop or in the Start menu."
LangString T_DONETEXT ${LANG_KOREAN} "바탕 화면과 시작 메뉴의 [${KO}]로 켤 수 있습니다."
LangString T_RUN ${LANG_ENGLISH} "Start it now"
LangString T_RUN ${LANG_KOREAN} "지금 켜기"
LangString T_OPEN ${LANG_ENGLISH} "${EN} is running. Please close the program, then press [Retry]."
LangString T_OPEN ${LANG_KOREAN} "${KO}가 켜져 있습니다. 프로그램을 닫은 다음 [다시 시도]를 눌러 주세요."
LangString T_64 ${LANG_ENGLISH} "This program needs 64-bit Windows."
LangString T_64 ${LANG_KOREAN} "64비트 윈도우에서만 쓸 수 있습니다."
LangString T_EARLIER ${LANG_ENGLISH} "Removing the earlier version"
LangString T_EARLIER ${LANG_KOREAN} "이전 판을 지우는 중"
LangString T_STUCK ${LANG_ENGLISH} "The earlier version could not be removed. The new version can be installed beside it, and the earlier one can be removed later from the list of apps in the Windows settings.$\r$\n$\r$\nContinue?"
LangString T_STUCK ${LANG_KOREAN} "이전 판을 지우지 못했습니다. 새 판은 따로 설치할 수 있고, 이전 판은 나중에 윈도우 설정의 앱 목록에서 지우면 됩니다.$\r$\n$\r$\n계속 설치할까요?"
LangString T_NOWRITE ${LANG_ENGLISH} "The files could not be written. Please pick another folder and run the setup again."
LangString T_NOWRITE ${LANG_KOREAN} "파일을 쓰지 못했습니다. 다른 폴더를 골라 다시 설치해 주세요."
LangString T_RECORDS ${LANG_ENGLISH} "Delete the records, notes and settings you collected as well?$\r$\n$\r$\n[No] keeps them, so a later installation continues where you left off."
LangString T_RECORDS ${LANG_KOREAN} "쌓아 둔 기록과 메모, 설정도 함께 지울까요?$\r$\n$\r$\n[아니요]를 누르면 남겨 두므로, 나중에 다시 설치했을 때 이어서 쓸 수 있습니다."

Var Update ; 1: started by the program itself
!macro LEAVE CODE ; a setup that cannot go on; the player who asked the program for the new version gets the program back
  SetErrorLevel ${CODE}
  ${If} $Update == 1
  ${AndIf} ${FileExists} "$INSTDIR\${HOST}"
    Exec '"$INSTDIR\${HOST}"'
  ${EndIf}
  Quit
!macroend

; the program file cannot be opened for writing while the program runs: ask to close it, never end it by force
!macro WAITCLOSED UN
Function ${UN}WaitClosed ; on the stack: the file name, then the folder
  Exch $R1
  Exch
  Exch $R7
  ${If} ${FileExists} "$R1\$R7"
    StrCpy $R8 0
    ${Do}
      ClearErrors
      FileOpen $R0 "$R1\$R7" a
      ${IfNot} ${Errors}
        FileClose $R0
        ${ExitDo}
      ${EndIf}
      ${If} $Update == 1
      ${AndIf} $R8 < 240 ; a minute
        IntOp $R8 $R8 + 1
        Sleep 250
        ${Continue}
      ${EndIf}
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(T_OPEN)" /SD IDCANCEL IDRETRY again
      !insertmacro LEAVE 2
      again:
    ${Loop}
  ${EndIf}
  Pop $R7
  Pop $R1
FunctionEnd
!macroend
!insertmacro WAITCLOSED ""
!insertmacro WAITCLOSED "un."

Function .onInit
  ; Chinese in traditional characters gets English, as in the program: the texts exist in simplified characters only
  ${If} $LANGUAGE == 2052
    System::Call 'kernel32::GetUserDefaultUILanguage() i .r0'
    ${If} $0 == 1028
    ${OrIf} $0 == 3076
    ${OrIf} $0 == 5124
      StrCpy $LANGUAGE 1033
    ${EndIf}
  ${EndIf}
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "$(T_64)" /SD IDOK
    Quit
  ${EndIf}
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  ${IfNot} ${Errors}
    StrCpy $Update 1
  ${EndIf}
FunctionEnd

Section
  SetShellVarContext current
  Push "${HOST}"
  Push $INSTDIR
  Call WaitClosed

  ; version 0.3 to 0.5, of another kind: let its own uninstaller take it away (records are kept in another folder)
  ReadRegStr $R2 HKCU "Software\8cb0257f-cc4d-5c31-91cb-5b0ae5d2fdaa" "InstallLocation"
  ${If} $R2 == ""
    ReadRegStr $R3 HKCU "${OLD}" "UninstallString"
    ${If} $R3 != ""
      StrCpy $R4 $R3 1
      ${If} $R4 == '"'
        StrCpy $R3 $R3 "" 1
        StrCpy $R5 0
        ${Do}
          StrCpy $R4 $R3 1 $R5
          ${If} $R4 == '"'
          ${OrIf} $R4 == ""
            ${ExitDo}
          ${EndIf}
          IntOp $R5 $R5 + 1
        ${Loop}
        StrCpy $R3 $R3 $R5
      ${EndIf}
      ${GetParent} $R3 $R2
    ${EndIf}
  ${EndIf}
  ${If} $R2 != ""
  ${AndIf} ${FileExists} "$R2\Uninstall SaveAtlas.exe"
    Push "${HOST16}"
    Push $R2
    Call WaitClosed
    DetailPrint "$(T_EARLIER)"
    InitPluginsDir
    CopyFiles /SILENT "$R2\Uninstall SaveAtlas.exe" "$PLUGINSDIR\old.exe"
    ExecWait '"$PLUGINSDIR\old.exe" /S /KEEP_APP_DATA _?=$R2' $R0
    ${If} ${FileExists} "$R2\resources\app.asar"
      MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(T_STUCK)" /SD IDOK IDOK beside
      !insertmacro LEAVE 3
      beside:
    ${EndIf}
  ${EndIf}

  ; version 0.6 to 1.6, under the earlier name: its files, shortcuts and entry in the list of apps go, its records in %APPDATA%\Save Atlas stay
  ReadRegStr $R6 HKCU "${KEY16}" "InstallLocation"
  ${If} $R6 != ""
    Push "${HOST16}"
    Push $R6
    Call WaitClosed
    DetailPrint "$(T_EARLIER)"
    Delete "$R6\SaveAtlas.exe"
    Delete "$R6\SaveAtlas.exe.config"
    Delete "$R6\Microsoft.Web.WebView2.Core.dll"
    Delete "$R6\Microsoft.Web.WebView2.WinForms.dll"
    Delete "$R6\runtimes\win-x64\native\WebView2Loader.dll"
    RMDir "$R6\runtimes\win-x64\native"
    RMDir "$R6\runtimes\win-x64"
    RMDir "$R6\runtimes"
    Delete "$R6\licenses\WebView2 SDK NOTICE.txt"
    Delete "$R6\licenses\WebView2 SDK.txt"
    Delete "$R6\licenses\에이투지체 OFL.txt"
    RMDir "$R6\licenses"
    Delete "$R6\uninstall.exe"
    RMDir "$R6" ; stays if anything else is in it
    RMDir /r "$LOCALAPPDATA\Save Atlas\WebView2" ; the browser's own cache
    RMDir "$LOCALAPPDATA\Save Atlas"
    DeleteRegKey HKCU "${KEY16}"
  ${EndIf}

  SetOutPath "$INSTDIR"
  ClearErrors
  File "${BIN}/${HOST}"
  File "${BIN}/${HOST}.config"
  File "${BIN}/Microsoft.Web.WebView2.Core.dll"
  File "${BIN}/Microsoft.Web.WebView2.WinForms.dll"
  SetOutPath "$INSTDIR\runtimes\win-x64\native"
  File "${BIN}/runtimes/win-x64/native/WebView2Loader.dll"
  SetOutPath "$INSTDIR\licenses"
  Delete "$INSTDIR\licenses\에이투지체 OFL.txt" ; its name up to 1.6
  File "licenses/*.txt"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  ${If} ${Errors}
    MessageBox MB_OK|MB_ICONSTOP "$(T_NOWRITE)" /SD IDOK
    !insertmacro LEAVE 4
  ${EndIf}
  ; one shortcut, in the language of this setup. An update brings back none that the player took away
  StrCpy $R3 1
  StrCpy $R4 1
  ${If} $Update == 1
  ${AndIfNot} ${FileExists} "$SMPROGRAMS\${KO}.lnk"
  ${AndIfNot} ${FileExists} "$SMPROGRAMS\${EN}.lnk"
    StrCpy $R3 0
  ${EndIf}
  ${If} $Update == 1
  ${AndIfNot} ${FileExists} "$DESKTOP\${KO}.lnk"
  ${AndIfNot} ${FileExists} "$DESKTOP\${EN}.lnk"
    StrCpy $R4 0
  ${EndIf}
  Delete "$SMPROGRAMS\${WAS}.lnk"
  Delete "$DESKTOP\${WAS}.lnk"
  Delete "$SMPROGRAMS\${KO}.lnk"
  Delete "$DESKTOP\${KO}.lnk"
  Delete "$SMPROGRAMS\${EN}.lnk"
  Delete "$DESKTOP\${EN}.lnk"
  ${If} $R3 == 1
    CreateShortcut "$SMPROGRAMS\$(T_NAME).lnk" "$INSTDIR\${HOST}"
  ${EndIf}
  ${If} $R4 == 1
    CreateShortcut "$DESKTOP\$(T_NAME).lnk" "$INSTDIR\${HOST}"
  ${EndIf}

  WriteRegStr HKCU "${KEY}" "DisplayName" "$(T_NAME)"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\${HOST}"
  WriteRegStr HKCU "${KEY}" "Publisher" "${MAKER}"
!ifdef URL
  WriteRegStr HKCU "${KEY}" "URLInfoAbout" "${URL}"
!endif
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $R0 $R1 $R2
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" $R0
  ${If} $Update == 1
    Exec '"$INSTDIR\${HOST}"'
  ${EndIf}
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Push "${HOST}"
  Push $INSTDIR
  Call un.WaitClosed
  Delete "$INSTDIR\${HOST}"
  Delete "$INSTDIR\${HOST}.config"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\runtimes\win-x64\native\WebView2Loader.dll"
  RMDir "$INSTDIR\runtimes\win-x64\native"
  RMDir "$INSTDIR\runtimes\win-x64"
  RMDir "$INSTDIR\runtimes"
  Delete "$INSTDIR\licenses\WebView2 SDK NOTICE.txt"
  Delete "$INSTDIR\licenses\WebView2 SDK.txt"
  Delete "$INSTDIR\licenses\A2Z font OFL.txt"
  Delete "$INSTDIR\licenses\Outfit font OFL.txt"
  Delete "$INSTDIR\licenses\Onest font OFL.txt"
  Delete "$INSTDIR\licenses\에이투지체 OFL.txt"
  RMDir "$INSTDIR\licenses"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR" ; stays if anything else is in it
  Delete "$SMPROGRAMS\${KO}.lnk"
  Delete "$DESKTOP\${KO}.lnk"
  Delete "$SMPROGRAMS\${EN}.lnk"
  Delete "$DESKTOP\${EN}.lnk"
  RMDir /r "$LOCALAPPDATA\Stellaris Strategy Tracker\WebView2" ; the browser's own cache
  RMDir /r "$LOCALAPPDATA\Stellaris Strategy Tracker\update" ; a newer version that was fetched and not used
  RMDir "$LOCALAPPDATA\Stellaris Strategy Tracker"
  DeleteRegKey HKCU "${KEY}"
  ; the records are the player's own work: they go only when the player says so, and never in a silent run
!ifdef TESTYES ; only to try the other answer without a person
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(T_RECORDS)" /SD IDYES IDNO +3
!else
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "$(T_RECORDS)" /SD IDNO IDNO +3
!endif
  RMDir /r "$APPDATA\Stellaris Strategy Tracker"
  RMDir /r "$APPDATA\Save Atlas"
SectionEnd
