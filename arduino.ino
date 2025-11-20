const int buttonPin = 2;
int lastState = HIGH;

void setup() {
  pinMode(buttonPin, INPUT_PULLUP);
  Serial.begin(9600);
}

void loop() {
  int state = digitalRead(buttonPin);

  // Detect button press (falling edge)
  if (state == LOW && lastState == HIGH) {
    Serial.println("JUMP");
  }

  lastState = state;
  delay(10);
}

