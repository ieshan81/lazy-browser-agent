Add-Type -AssemblyName System.Drawing

$root = Join-Path $PSScriptRoot ".."
$outDir = Join-Path $root "docs\screenshots"
$iconPath = Join-Path $root "icons\icon128.png"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function New-Font($size, $style = [System.Drawing.FontStyle]::Regular) {
  return New-Object System.Drawing.Font "Segoe UI", $size, $style
}

function Draw-RoundedRect($g, $brush, $x, $y, $w, $h, $r) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc($x, $y, $r * 2, $r * 2, 180, 90)
  $path.AddArc($x + $w - $r * 2, $y, $r * 2, $r * 2, 270, 90)
  $path.AddArc($x + $w - $r * 2, $y + $h - $r * 2, $r * 2, $r * 2, 0, 90)
  $path.AddArc($x, $y + $h - $r * 2, $r * 2, $r * 2, 90, 90)
  $path.CloseFigure()
  $g.FillPath($brush, $path)
  $path.Dispose()
}

function Draw-Panel($g, $w, $h, $mode) {
  $bg = [System.Drawing.Color]::FromArgb(255, 43, 45, 56)
  $surface = [System.Drawing.Color]::FromArgb(255, 43, 45, 56)
  $text = [System.Drawing.Color]::FromArgb(255, 238, 240, 246)
  $muted = [System.Drawing.Color]::FromArgb(255, 154, 163, 184)
  $accent = [System.Drawing.Color]::FromArgb(255, 124, 108, 240)
  $success = [System.Drawing.Color]::FromArgb(255, 61, 214, 140)

  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::ClearTypeGridFit
  $g.Clear($bg)

  $brushBg = New-Object System.Drawing.SolidBrush $surface
  $brushText = New-Object System.Drawing.SolidBrush $text
  $brushMuted = New-Object System.Drawing.SolidBrush $muted
  $brushAccent = New-Object System.Drawing.SolidBrush $accent
  $brushSuccess = New-Object System.Drawing.SolidBrush $success
  $penBorder = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(20, 255, 255, 255))

  # Header card
  Draw-RoundedRect $g $brushBg 12 12 ($w - 24) 88 16
  $g.DrawRectangle($penBorder, 12, 12, $w - 24, 88)

  if (Test-Path $iconPath) {
    $icon = [System.Drawing.Image]::FromFile($iconPath)
    $g.DrawImage($icon, 24, 24, 42, 42)
    $icon.Dispose()
  } else {
    $fontBolt = New-Font 20
    $g.DrawString("⚡", $fontBolt, $brushAccent, 30, 28)
    $fontBolt.Dispose()
  }

  $fontH1 = New-Font 17 ([System.Drawing.FontStyle]::Bold)
  $fontSub = New-Font 11
  $fontTag = New-Font 9 ([System.Drawing.FontStyle]::Italic)
  $g.DrawString("LAZY", $fontH1, $brushText, 76, 22)
  $g.DrawString("Browser Agent", $fontSub, $brushMuted, 76, 44)
  $g.DrawString("Large Scale Autonomous Zero-effort Yielder", $fontTag, $brushMuted, 76, 62)

  # Status bar
  Draw-RoundedRect $g $brushBg 12 108 ($w - 24) 34 12
  $dotColor = if ($mode -eq "running") { $success } else { $accent }
  $brushDot = New-Object System.Drawing.SolidBrush $dotColor
  $g.FillEllipse($brushDot, 24, 119, 10, 10)
  $brushDot.Dispose()
  $fontStatus = New-Font 12
  $statusText = if ($mode -eq "running") { "Agent running..." } else { "Ready" }
  $g.DrawString($statusText, $fontStatus, $brushText, 42, 116)

  if ($mode -eq "settings") {
    Draw-RoundedRect $g $brushBg 12 150 ($w - 24) 250 16
    $fontTitle = New-Font 14 ([System.Drawing.FontStyle]::Bold)
    $fontLabel = New-Font 11
    $g.DrawString("Settings", $fontTitle, $brushText, 24, 164)
    $g.DrawString("Provider", $fontLabel, $brushMuted, 24, 196)
    Draw-RoundedRect $g $brushBg 24 216 ($w - 48) 34 10
    $g.DrawString("Ollama - Free, local", $fontLabel, $brushText, 32, 224)
    $g.DrawString("Model", $fontLabel, $brushMuted, 24, 262)
    Draw-RoundedRect $g $brushBg 24 282 ($w - 48) 34 10
    $g.DrawString("llama3.1:8b", $fontLabel, $brushText, 32, 290)
    $brushBtn = New-Object System.Drawing.SolidBrush $accent
    Draw-RoundedRect $g $brushBtn 24 332 ($w - 48) 38 12
    $fontBtn = New-Font 12 ([System.Drawing.FontStyle]::Bold)
    $g.DrawString("Save Settings", $fontBtn, $brushText, 24 + (($w - 48) / 2) - 52, 340)
    $fontTitle.Dispose(); $fontLabel.Dispose(); $fontBtn.Dispose(); $brushBtn.Dispose()
  } elseif ($mode -eq "running") {
    Draw-RoundedRect $g $brushBg 12 150 ($w - 24) 120 16
    $fontMsg = New-Font 12
    $g.DrawString("User: Like the video on this page", $fontMsg, $brushText, 24, 168)
    $g.DrawString("LAZY: click_by_text 'Like'", $fontMsg, $brushAccent, 24, 196)
    $g.DrawString("LAZY: Task complete.", $fontMsg, $brushSuccess, 24, 224)
    $fontMsg.Dispose()
  } else {
    Draw-RoundedRect $g $brushBg 12 150 ($w - 24) 180 16
    $fontTitle = New-Font 15 ([System.Drawing.FontStyle]::Bold)
    $fontBody = New-Font 12
    $g.DrawString("What should I do?", $fontTitle, $brushText, 24, 168)
    $g.DrawString("Describe a task in plain English.", $fontBody, $brushMuted, 24, 198)
    $g.DrawString("* Like a YouTube video", $fontBody, $brushMuted, 24, 228)
    $g.DrawString("* Search Google for something", $fontBody, $brushMuted, 24, 252)
    $g.DrawString("* Fill out a form", $fontBody, $brushMuted, 24, 276)
    $fontTitle.Dispose(); $fontBody.Dispose()
  }

  # Footer
  Draw-RoundedRect $g $brushBg 12 ($h - 92) ($w - 24) 80 16
  $fontInput = New-Font 11
  $placeholder = if ($mode -eq "running") { "Like the video on this page" } else { "e.g. Like the video on this page" }
  $g.DrawString($placeholder, $fontInput, $brushMuted, 24, $h - 78)
  $brushBtn = New-Object System.Drawing.SolidBrush $accent
  Draw-RoundedRect $g $brushBtn ($w - 130) ($h - 44) 108 32 10
  $fontBtn = New-Font 11 ([System.Drawing.FontStyle]::Bold)
  $btnLabel = if ($mode -eq "running") { "Stop" } else { "Run Agent" }
  $g.DrawString($btnLabel, $fontBtn, $brushText, $w - 118, $h - 36)

  $fontH1.Dispose(); $fontSub.Dispose(); $fontTag.Dispose()
  $fontStatus.Dispose(); $fontInput.Dispose(); $fontBtn.Dispose()
  $brushBg.Dispose(); $brushText.Dispose(); $brushMuted.Dispose()
  $brushAccent.Dispose(); $brushSuccess.Dispose(); $brushBtn.Dispose()
  $penBorder.Dispose()
}

function Save-Screenshot([string]$name, [string]$mode) {
  $w = 360; $h = 520
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  Draw-Panel $g $w $h $mode
  $path = Join-Path $outDir $name
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  Write-Output "Created $path"
}

Save-Screenshot "welcome.png" "welcome"
Save-Screenshot "settings.png" "settings"
Save-Screenshot "agent-running.png" "running"
