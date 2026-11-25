Add-Type -AssemblyName System.Drawing
$root = "c:\Users\DELL\Desktop\Digital-Leap-Internship-Management-System"
$u = "C:\Users\DELL\.gemini\antigravity\brain\0c2d3492-7e4c-43e5-97bc-2bb39259ce16\.user_uploaded"
New-Item -ItemType Directory -Force "$root\assets","$root\public\img","$root\uploads" | Out-Null

# 1. University logo (media_1795634731035_18fa934c.png): trim the blurred outer frame cleanly
#    without distorting or recolouring the university crest.
$uniSrc = [System.Drawing.Bitmap]::FromFile("$u\media_1795634731035_18fa934c.png")
# Exact white-frame bounds: x=21..395 (w=375), y=111..319 (h=209)
$uniRect = New-Object System.Drawing.Rectangle 21, 111, 375, 209
$uniOut = New-Object System.Drawing.Bitmap 375, 209
$g1 = [System.Drawing.Graphics]::FromImage($uniOut)
$g1.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g1.DrawImage($uniSrc, (New-Object System.Drawing.Rectangle 0, 0, 375, 209), $uniRect, [System.Drawing.GraphicsUnit]::Pixel)
$g1.Dispose()
$uniOut.Save("$root\assets\logo.png", [System.Drawing.Imaging.ImageFormat]::Png)
$uniOut.Save("$root\public\img\logo.png", [System.Drawing.Imaging.ImageFormat]::Png)
$uniOut.Dispose()
$uniSrc.Dispose()

# 2. LEAP logo (media_1795634777659_d1bf3c93.jpg): save as assets/leap-logo.png,
#    then trim extra whitespace & outer page frame cleanly into assets/leap-logo-clean.png.
$leapSrc = [System.Drawing.Bitmap]::FromFile("$u\media_1795634777659_d1bf3c93.jpg")
$leapSrc.Save("$root\assets\leap-logo.png", [System.Drawing.Imaging.ImageFormat]::Png)

$w = $leapSrc.Width; $h = $leapSrc.Height
# Scan interior (skip 15% left/right and top 15% where the outer page border line sits)
$xStart = [int]($w * 0.20); $xEnd = [int]($w * 0.80)
$yStart = [int]($h * 0.15); $yEnd = [int]($h * 0.98)
$minX = $xEnd; $maxX = $xStart; $minY = $yEnd; $maxY = $yStart
for ($y = $yStart; $y -lt $yEnd; $y++) {
  for ($x = $xStart; $x -lt $xEnd; $x++) {
    $c = $leapSrc.GetPixel($x, $y)
    if ($c.R -lt 200 -or $c.G -lt 200 -or $c.B -lt 200) {
      if ($x -lt $minX) { $minX = $x }
      if ($x -gt $maxX) { $maxX = $x }
      if ($y -lt $minY) { $minY = $y }
      if ($y -gt $maxY) { $maxY = $y }
    }
  }
}
$pad = 8
$cx = [Math]::Max(0, $minX - $pad)
$cy = [Math]::Max(0, $minY - $pad)
$cw = [Math]::Min($w - $cx, ($maxX - $minX + 1) + 2 * $pad)
$ch = [Math]::Min($h - $cy, ($maxY - $minY + 1) + 2 * $pad)
$leapRect = New-Object System.Drawing.Rectangle $cx, $cy, $cw, $ch
$leapClean = New-Object System.Drawing.Bitmap $cw, $ch
$g2 = [System.Drawing.Graphics]::FromImage($leapClean)
$g2.Clear([System.Drawing.Color]::White)
$g2.DrawImage($leapSrc, (New-Object System.Drawing.Rectangle 0, 0, $cw, $ch), $leapRect, [System.Drawing.GraphicsUnit]::Pixel)
$g2.Dispose()
$leapClean.Save("$root\assets\leap-logo-clean.png", [System.Drawing.Imaging.ImageFormat]::Png)
$leapClean.Save("$root\public\img\leap-logo-clean.png", [System.Drawing.Imaging.ImageFormat]::Png)

# 3. Favicon (64x64 and 32x32) made from the LEAP logo, preserving aspect ratio
foreach ($sz in @(64, 32)) {
  $fav = New-Object System.Drawing.Bitmap $sz, $sz
  $gf = [System.Drawing.Graphics]::FromImage($fav)
  $gf.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $gf.Clear([System.Drawing.Color]::White)
  $scale = [Math]::Min(($sz - 4) / $cw, ($sz - 4) / $ch)
  $dw = [int]($cw * $scale); $dh = [int]($ch * $scale)
  $dx = [int](($sz - $dw) / 2); $dy = [int](($sz - $dh) / 2)
  $gf.DrawImage($leapClean, (New-Object System.Drawing.Rectangle $dx, $dy, $dw, $dh))
  $gf.Dispose()
  $name = if ($sz -eq 64) { "favicon-64.png" } else { "favicon.png" }
  $fav.Save("$root\public\img\$name", [System.Drawing.Imaging.ImageFormat]::Png)
  $fav.Dispose()
}
$leapClean.Dispose()
$leapSrc.Dispose()
Write-Output "Trimmed LEAP box: x=$cx y=$cy w=$cw h=$ch"
Get-ChildItem "$root\assets","$root\public\img" | Select-Object Name, Length
