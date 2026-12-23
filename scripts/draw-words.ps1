# Draws the card's words and the name in Thmanyah as PNGs: -root holds words.json and thm\<dir>\<one .otf>, -out is words\.
# The font files come from font.thmanyah.com and must never be committed or published (their licence).
param($root, $out)
Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture
$items = Get-Content (Join-Path $root 'words.json') -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($item in $items) {
  $dir = New-Object Uri((Join-Path $root "thm\$($item.dir)\"))
  $face = @([Windows.Media.Fonts]::GetTypefaces($dir))[0]
  # "~" marks where a word stretches (kashida) until it is "width" wide
  if ($item.width) {
    $plain = $item.text
    $best = $null
    foreach ($n in 0..60) {
      $try = New-Object Windows.Media.FormattedText($plain.Replace('~', [string]::new([char]0x0640, $n)), [Globalization.CultureInfo]::GetCultureInfo('ar-SA'), [Windows.FlowDirection]::RightToLeft, $face, [double]$item.size, [Windows.Media.Brushes]::White)
      $off = [math]::Abs($try.BuildGeometry((New-Object Windows.Point(1000, 0))).Bounds.Width - $item.width)
      if ($null -eq $best -or $off -lt $best.off) { $best = @{ off = $off; text = $try.Text } }
    }
    $item.text = $best.text
  }
  # one word, or several in their own colours, laid right to left on one baseline
  $parts = if ($item.parts) { @($item.parts) } else { @($item) }
  $drawn = @()
  $edge = $null
  foreach ($part in $parts) {
    $ft = New-Object Windows.Media.FormattedText($part.text, [Globalization.CultureInfo]::GetCultureInfo('ar-SA'), [Windows.FlowDirection]::RightToLeft, $face, [double]$item.size, [Windows.Media.Brushes]::White)
    $shape = $ft.BuildGeometry((New-Object Windows.Point(1000, 0)))
    if ($null -ne $edge) { $shape.Transform = New-Object Windows.Media.TranslateTransform(($edge - 0.25 * $item.size - $shape.Bounds.Right), 0) }
    $edge = $shape.Bounds.Left
    $drawn += @{ shape = $shape; fill = $part.fill }
  }
  $box = $drawn[0].shape.Bounds
  foreach ($one in $drawn) { $box = [Windows.Rect]::Union($box, $one.shape.Bounds) }
  # one height for every word of a size, hung on the baseline, so words side by side sit on one line
  $top = [math]::Floor(($ft.Baseline - 1.0 * $item.size) * 10) / 10
  $tall = [math]::Ceiling(1.45 * $item.size)
  if ($box.Y -lt $top) { $top = [math]::Floor($box.Y) - 1 }
  if ($box.Bottom -gt $top + $tall) { $tall = [math]::Ceiling($box.Bottom - $top) + 1 }
  $left = [math]::Floor($box.X) - 1
  $wide = [math]::Ceiling($box.Width) + 2
  # a picture four times the size, so it stays sharp on any phone (the preview server does not serve svg)
  $visual = New-Object Windows.Media.DrawingVisual
  $g = $visual.RenderOpen()
  $g.PushTransform((New-Object Windows.Media.ScaleTransform(4, 4)))
  $g.PushTransform((New-Object Windows.Media.TranslateTransform((-$left), (-$top))))
  foreach ($one in $drawn) {
    $brush = New-Object Windows.Media.SolidColorBrush([Windows.Media.ColorConverter]::ConvertFromString($one.fill))
    $g.DrawGeometry($brush, $null, $one.shape)
  }
  $g.Close()
  $bitmap = New-Object Windows.Media.Imaging.RenderTargetBitmap(($wide * 4), ($tall * 4), 96, 96, [Windows.Media.PixelFormats]::Pbgra32)
  $bitmap.Render($visual)
  $png = New-Object Windows.Media.Imaging.PngBitmapEncoder
  $png.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
  $file = [IO.File]::Create((Join-Path $out "$($item.file).png"))
  $png.Save($file)
  $file.Close()
  "{0}: {1}x{2} {3} overflow top={4:N1} bottom={5:N1} [{6} {7}]" -f $item.file, $wide, $tall, $face.FontFamily.FamilyNames.Values, ($top - $box.Y), ($box.Bottom - $top - $tall), $face.Weight, (Get-Item (Join-Path $out "$($item.file).png")).Length
}
