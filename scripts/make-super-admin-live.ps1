# Makes an account the super admin on the LIVE site.
# It asks for the live database address (hidden as you paste) and your email.
# The address is only kept in this window while the command runs; it is never saved.
Set-Location (Split-Path $PSScriptRoot)
$secure = Read-Host "Paste the live DATABASE_URL from Vercel (it stays hidden)" -AsSecureString
$env:DATABASE_URL = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
$env:QP_SKIP_EMAIL_VERIFICATION = "1"
$env:NODE_OPTIONS = "--use-system-ca"
$email = Read-Host "The email of their Qaaraan Pay account"
npm run make-super-admin -- $email
Remove-Item Env:DATABASE_URL
Read-Host "Finished. Press Enter to close"
