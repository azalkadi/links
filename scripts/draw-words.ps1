# Draws the card's words and the name in Thmanyah as PNGs: -root holds words.json and thm\<dir>\<one .otf>, -out is words\.
# The font files come from font.thmanyah.com and must never be committed or published (their licence).
param($root, $out)
Add-Type -AssemblyName PresentationCore, WindowsBase
$inv = [Globalization.CultureInfo]::InvariantCulture
$items = Get-Content (Join-Path $root 'words.json') -Raw -Encoding UTF8 | ConvertFrom-Json
function Get-WideA($extra) {
  $e = $extra * 16
  $arm = "M78,58 C130,40 220,32 300,32 L{0},32 C{1},32 {2},70 {2},140 L{2},300 C{2},318 {3},326 {4},326 C{5},326 {6},322 {7},317 L{8},326 C{9},362 {10},380 {11},380 C{12},380 {13},355 {13},310 L{13},126 C{13},98 {14},88 {15},88 L260,88 C180,88 126,102 97,163 L84,163 Z" -f (205+$e), (300+$e), (346+$e), (356+$e), (368+$e), (378+$e), (386+$e), (392+$e), (400+$e), (372+$e), (340+$e), (308+$e), (262+$e), (240+$e), (206+$e), (172+$e)
  $bowl = "M{0},165 L250,165 C118,170 32,214 32,285 C32,345 76,380 142,380 L{1},380 C{2},380 {3},370 {4},351 L{5},308 L{5},165 Z M{6},201 L268,201 C186,201 144,224 144,262 C144,298 170,320 216,320 L{7},320 C{8},320 {9},304 {6},284 Z" -f (242+$e), (132+$e), (166+$e), (190+$e), (210+$e), (242+$e), (240+$e), (178+$e), (204+$e), (226+$e)
  $whole = [Windows.Media.Geometry]::Combine([Windows.Media.Geometry]::Parse("F1 $arm"), [Windows.Media.Geometry]::Parse("F0 $bowl"), 'Union', $null, 0.01, 'Absolute')
  # back from the 16x grid to the font's own units
  $back = New-Object Windows.Media.Matrix(0.0625, 0, 0, 0.0625, (0.2 - 2), (18.72 - 2))
  $whole.Transform = New-Object Windows.Media.MatrixTransform($back)
  $whole
}
foreach ($item in $items) {
  $dir = New-Object Uri((Join-Path $root "thm\$($item.dir)\"))
  $face = @([Windows.Media.Fonts]::GetTypefaces($dir))[0]
  # "~" marks where a word stretches (kashida) until it is "width" wide
  if ($item.width -and -not $item.segments) {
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
  # "ltr" words are English: same face, left to right
  $culture = [Globalization.CultureInfo]::GetCultureInfo($(if ($item.ltr) { 'en-US' } else { 'ar-SA' }))
  $flow = if ($item.ltr) { [Windows.FlowDirection]::LeftToRight } else { [Windows.FlowDirection]::RightToLeft }
  $parts = if ($item.parts) { @($item.parts) } else { @($item) }
  $drawn = @()
  $edge = $null
  foreach ($part in $parts) {
    $ft = New-Object Windows.Media.FormattedText($part.text, $culture, $flow, $face, [double]$item.size, [Windows.Media.Brushes]::White)
    $shape = $ft.BuildGeometry((New-Object Windows.Point(1000, 0)))
    if ($null -ne $edge) {
      $move = if ($item.ltr) { $edge + 0.25 * $item.size - $shape.Bounds.Left } else { $edge - 0.25 * $item.size - $shape.Bounds.Right }
      $shape.Transform = New-Object Windows.Media.TranslateTransform($move, 0)
    }
    $edge = if ($item.ltr) { $shape.Bounds.Right } else { $shape.Bounds.Left }
    $drawn += @{ shape = $shape; fill = $part.fill }
  }
  # English: one letter drawn wide by hand, until the name is "width" wide
  if ($item.segments) {
    $drawn = @()
    $made = @()
    foreach ($part in $item.segments) {
      $ft = New-Object Windows.Media.FormattedText($part.text, $culture, $flow, $face, [double]$item.size, [Windows.Media.Brushes]::White)
      $made += @{ ft = $ft; part = $part; advance = $ft.WidthIncludingTrailingWhitespace }
    }
    $extra = $item.width - ($made | ForEach-Object { $_.advance } | Measure-Object -Sum).Sum
    "{0}: the wide letter is {1:N0} wider" -f $item.file, $extra
    $x = 1000
    foreach ($one in $made) {
      if ($one.part.wide) {
        # made for the letter a at size 40
        $shape = Get-WideA $extra
        $place = New-Object Windows.Media.TransformGroup
        $place.Children.Add($shape.Transform)
        $place.Children.Add((New-Object Windows.Media.TranslateTransform($x, 0)))
        $shape.Transform = $place
        $x += $one.advance + $extra
      } else {
        $shape = $one.ft.BuildGeometry((New-Object Windows.Point($x, 0)))
        $x += $one.advance
      }
      $drawn += @{ shape = $shape; fill = $one.part.fill }
    }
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
