Var TouchgrassStandalone

!macro NSIS_HOOK_PREINSTALL
  StrCpy $TouchgrassStandalone 0
  ${GetOptions} $CMDLINE "/TGSTANDALONEUPDATE" $0
  ${IfNot} ${Errors}
    ; Only carry ownership forward when updating the registered standalone installation.
    ReadRegStr $0 SHCTX "${UNINSTKEY}" "TouchgrassStandaloneVersion"
    ReadRegStr $1 SHCTX "${UNINSTKEY}" "DisplayVersion"
    ReadRegStr $2 SHCTX "${UNINSTKEY}" "InstallLocation"
    ${If} $UpdateMode != 1
    ${OrIf} $0 == ""
    ${OrIf} $0 != $1
    ${OrIf} $2 != '$\"$INSTDIR$\"'
      SetErrorLevel 1
      Abort "The standalone touchgrass installation could not be confirmed. Use your original installation source."
    ${EndIf}
    StrCpy $TouchgrassStandalone 1
  ${ElseIfNot} ${Silent}
  ${AndIf} $PassiveMode != 1
  ${AndIf} $UpdateMode != 1
    ; Package managers can run this same installer interactively, so require a positive answer.
    MessageBox MB_YESNO|MB_DEFBUTTON2 "Did you download this installer directly from the touchgrass GitHub Releases page? Choose Yes to enable in-app updates for this installation. If you used a package manager or are unsure, choose No." IDNO touchgrass_ownership_confirmed
    StrCpy $TouchgrassStandalone 1
    touchgrass_ownership_confirmed:
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ${If} $TouchgrassStandalone = 1
    WriteRegStr SHCTX "${UNINSTKEY}" "TouchgrassStandaloneVersion" "${VERSION}"
  ${Else}
    DeleteRegValue SHCTX "${UNINSTKEY}" "TouchgrassStandaloneVersion"
  ${EndIf}
!macroend
