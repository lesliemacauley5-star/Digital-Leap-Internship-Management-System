Add-Type -AssemblyName System.Drawing
$root = "c:\Users\DELL\Desktop\Digital-Leap-Internship-Management-System"
$out = "$root\public\img"
New-Item -ItemType Directory -Force $out | Out-Null
$src = [System.Drawing.Bitmap]::FromFile("$root\assets\luct-logo-original.png")

function Save-Crop($rect, $w, $h, $path, $bg) {
  $dst = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.Clear($bg)
  # keep aspect ratio, centre inside target
  $scale = [Math]::Min($w / $rect.Width, $h / $rect.Height)
  $dw = [int]($rect.Width * $scale); $dh = [int]($rect.Height * $scale)
  $dx = [int](($w - $dw) / 2); $dy = [int](($h - $dh) / 2)
  $g.DrawImage($src, (New-Object System.Drawing.Rectangle $dx, $dy, $dw, $dh), $rect, [System.Drawing.GraphicsUnit]::Pixel)
  $g.Dispose()
  $dst.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $dst.Dispose()
}
$white = [System.Drawing.Color]::White
$ink = [System.Drawing.Color]::FromArgb(17, 17, 17)
# Full logo with its white frame, blurred background removed
$full = New-Object System.Drawing.Rectangle 21, 111, 375, 209
Save-Crop $full 750 418 "$out\luct-logo.png" $white
Save-Crop $full 375 209 "$out\luct-logo-sm.png" $white
# Inner black panel only (no white frame): used on the dark sidebar and login mark
$inner = New-Object System.Drawing.Rectangle 36, 118, 351, 167
Save-Crop $inner 702 334 "$out\luct-mark.png" $ink
# Favicon: square crop of the black panel's centre, letterboxed in ink
$fav = New-Object System.Drawing.Rectangle 36, 118, 351, 167
Save-Crop $fav 64 64 "$out\favicon-64.png" $ink
Save-Crop $fav 32 32 "$out\favicon.png" $ink
# Also keep a cropped JPG master in assets as the brief asks for luct-logo.jpg
$jpg = New-Object System.Drawing.Bitmap 750, 418
$g = [System.Drawing.Graphics]::FromImage($jpg); $g.InterpolationMode = 'HighQualityBicubic'
$g.DrawImage($src, (New-Object System.Drawing.Rectangle 0, 0, 750, 418), $full, [System.Drawing.GraphicsUnit]::Pixel); $g.Dispose()
$jpg.Save("$root\assets\luct-logo.jpg", [System.Drawing.Imaging.ImageFormat]::Jpeg); $jpg.Dispose()
$src.Dispose()
Get-ChildItem $out | Select-Object Name, Length
