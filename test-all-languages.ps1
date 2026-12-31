$endpoint = "http://localhost:8081/api/tts"

$tests = @(
    @{ lang = "English (US)"; voice = "en-US-female-1"; label = "Bella";   text = "Hello, welcome to our Text-to-Speech studio." }
    @{ lang = "English (US)"; voice = "en-US-female-2"; label = "Sarah";   text = "Testing Sarah voice output." }
    @{ lang = "English (US)"; voice = "en-US-male-1";   label = "Roger";   text = "Testing Roger voice output." }
    @{ lang = "English (US)"; voice = "en-US-male-2";   label = "Charlie"; text = "Testing Charlie voice output." }
    @{ lang = "Hindi";        voice = "hi-IN-female-1"; label = "Mani";    text = "नमस्ते, हमारे टेक्स्ट-टू-स्पीच ऐप में आपका स्वागत है।" }
    @{ lang = "Kannada";      voice = "kn-IN-female-1"; label = "Kavya";   text = "ನಮಸ್ಕಾರ, ನಮ್ಮ ಟೆಕ್ಸ್ಟ್-ಟು-ಸ್ಪೀಚ್ ಅಪ್ಲಿಕೇಶನ್‌ಗೆ ಸ್ವಾಗತ." }
    @{ lang = "Kannada";      voice = "kn-IN-male-1";   label = "Raju";    text = "ನಮಸ್ಕಾರ, ರಾಜು ಧ್ವನಿ ಪರೀಕ್ಷೆ." }
    @{ lang = "Marathi";      voice = "mr-IN-female-1"; label = "Sneha";   text = "नमस्कार, आमच्या टेक्स्ट-टू-स्पीच अ‍ॅपमध्ये तुमचं स्वागत आहे." }
    @{ lang = "French";       voice = "fr-FR-female-1"; label = "Camille"; text = "Bonjour, bienvenue dans notre application de synthèse vocale." }
    @{ lang = "German";       voice = "de-DE-male-1";   label = "Lukas";   text = "Hallo, willkommen bei unserer Text-to-Speech-Anwendung." }
    @{ lang = "Spanish";      voice = "es-ES-female-1"; label = "Sofia";   text = "Hola, bienvenido a nuestra aplicación de texto a voz." }
)

$results = foreach ($t in $tests) {
    $body = @{
        text     = $t.text
        language = $t.lang
        voice    = $t.voice
    } | ConvertTo-Json -Depth 3

    try {
        $resp = Invoke-RestMethod -Uri $endpoint -Method Post -ContentType "application/json; charset=utf-8" -Body $body -TimeoutSec 30
        [PSCustomObject]@{
            Language = $t.lang
            Voice    = "$($t.label) ($($t.voice))"
            Status   = "OK"
            AudioUrl = $resp.audioUrl
            Error    = ""
        }
    } catch {
        $errMsg = $_.Exception.Message
        if ($_.ErrorDetails.Message) { $errMsg = $_.ErrorDetails.Message }
        [PSCustomObject]@{
            Language = $t.lang
            Voice    = "$($t.label) ($($t.voice))"
            Status   = "FAIL"
            AudioUrl = ""
            Error    = $errMsg
        }
    }
}

$results | Format-Table -AutoSize -Wrap