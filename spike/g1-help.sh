openclaw --help 2>&1 | sed -n '1,80p'
echo ====; openclaw agent --help 2>&1 | head -45
echo ====; openclaw gateway run --help 2>&1 | head -40
echo ====; openclaw agents --help 2>&1 | head -30
