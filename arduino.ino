#include <SevSeg.h>

SevSeg sevseg;

String incoming = "";
int score = 0;
int deaths = 0;

void setup() {
  Serial.begin(9600);

  // Configure your seven-seg display here
  byte numDigits = 4;
  byte digitPins[] = {2, 3, 4, 5};
  byte segmentPins[] = {6, 7, 8, 9, 10, 11, 12, 13};
  bool resistorsOnSegments = true;
  sevseg.begin(COMMON_CATHODE, numDigits, digitPins, segmentPins, resistorsOnSegments);
  sevseg.setBrightness(90);
}

void loop() {
  // Read incoming serial
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') {
      processMessage(incoming);
      incoming = "";
    } else {
      incoming += c;
    }
  }

  // Refresh display
  sevseg.refreshDisplay();
}

void processMessage(String msg) {
  if (msg.startsWith("S")) {
    score = msg.substring(1).toInt();
    sevseg.setNumber(score);
  }

  if (msg.startsWith("D")) {
    deaths = msg.substring(1).toInt();
    sevseg.setNumber(deaths);  // or alternate between score/death
  }
}




/*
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

*/
