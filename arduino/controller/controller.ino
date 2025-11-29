const int buttonPin = A0;     // bouton entre A0 et GND
int buttonState = HIGH;        // état actuel
int lastButtonState = HIGH;    // état précédent

unsigned long lastDebounceTime = 0;
unsigned long debounceDelay = 50; // anti-rebond

void setup() {
  Serial.begin(9600);

  // on active la résistance interne d'arduino, pull-up
  pinMode(buttonPin, INPUT_PULLUP);
}

void loop() {

  int reading = digitalRead(buttonPin);

  // Détection changement d'état (rebond)
  if (reading != lastButtonState) {
    lastDebounceTime = millis();
  }

  // On valide après 50 ms de stabilité
  if ((millis() - lastDebounceTime) > debounceDelay) {

    // Si l'état est différent de celui mémorisé c'est un vrai changement
    if (reading != buttonState) {
      buttonState = reading;

      // bouton appuyé = LOW (car INPUT_PULLUP)
      if (buttonState == LOW) {
        Serial.println("JUMP");
      }
    }
  }

  lastButtonState = reading;
}
