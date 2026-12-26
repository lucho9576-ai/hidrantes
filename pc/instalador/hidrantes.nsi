; Instala Hidrantes para el usuario actual, sin permisos de administrador de Windows.
Unicode true
!include "MUI2.nsh"
!ifndef VERSION
  !define VERSION "0.0.0"
!endif
!define CLAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\Hidrantes"
Name "Hidrantes"
OutFile "..\..\salida\Instalar-Hidrantes.exe"
InstallDir "$LOCALAPPDATA\Programs\Hidrantes"
InstallDirRegKey HKCU "${CLAVE}" "InstallLocation"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ManifestDPIAware true
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "Hidrantes"
VIAddVersionKey "FileDescription" "Instalador de Hidrantes"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" ""
!define MUI_ICON "hidrantes.ico"
!define MUI_UNICON "hidrantes.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Instalar Hidrantes"
!define MUI_WELCOMEPAGE_TEXT "Se instalará Hidrantes en este computador, con un ícono en el escritorio y otro en el menú Inicio.$\r$\n$\r$\nSi ya lo tiene instalado, se actualizará. Los registros se conservan.$\r$\n$\r$\nToque Instalar para continuar."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Hidrantes.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir Hidrantes"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

; Windows no deja reemplazar un programa abierto. Los datos se guardan al instante, así que cerrarlo no pierde nada.
!macro CERRAR
  nsExec::Exec '"$SYSDIR\taskkill.exe" /F /IM Hidrantes.exe'
  Pop $0
  Sleep 700
!macroend

Section
  !insertmacro CERRAR
  SetOutPath "$INSTDIR"
  File "..\..\salida\Hidrantes.exe"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortcut "$DESKTOP\Hidrantes.lnk" "$INSTDIR\Hidrantes.exe"
  CreateShortcut "$SMPROGRAMS\Hidrantes.lnk" "$INSTDIR\Hidrantes.exe"
  WriteRegStr HKCU "${CLAVE}" "DisplayName" "Hidrantes"
  WriteRegStr HKCU "${CLAVE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLAVE}" "DisplayIcon" "$INSTDIR\Hidrantes.exe"
  WriteRegStr HKCU "${CLAVE}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${CLAVE}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegStr HKCU "${CLAVE}" "QuietUninstallString" '"$INSTDIR\Desinstalar.exe" /S'
  WriteRegDWORD HKCU "${CLAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLAVE}" "NoRepair" 1
SectionEnd

; Quita solo lo que instaló. Los datos de %AppData%\Hidrantes se conservan.
Section "Uninstall"
  !insertmacro CERRAR
  Delete "$INSTDIR\Hidrantes.exe"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\Hidrantes.lnk"
  Delete "$SMPROGRAMS\Hidrantes.lnk"
  DeleteRegKey HKCU "${CLAVE}"
SectionEnd
