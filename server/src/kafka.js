const { Kafka, Partitioners } = require("kafkajs");

class KafkaService {
  constructor() {
    this.kafka = new Kafka({
      clientId: "chat-app",
      brokers: [process.env.KAFKA_BROKER || "localhost:9092"],
    });

    this.producer = this.kafka.producer({
      createPartitioner: Partitioners.LegacyPartitioner,
    });
    this.consumer = this.kafka.consumer({ groupId: "chat-group" });
    this.topic = process.env.KAFKA_TOPIC || "chat-messages";
  }

  async connect() {
    await this.producer.connect();
    console.log("Kafka producer connected");

    await this.consumer.connect();
    console.log("Kafka consumer connected");

    await this.consumer.subscribe({ topic: this.topic, fromBeginning: false });
    console.log(`Subscribed to topic: ${this.topic}`);
  }

  async sendMessage(message) {
    await this.producer.send({
      topic: this.topic,
      messages: [{ value: JSON.stringify(message) }],
    });
  }

  async startConsumer(onMessage) {
    await this.consumer.run({
      eachMessage: async ({ message }) => {
        const data = JSON.parse(message.value.toString());
        onMessage(data);
      },
    });
  }

  async disconnect() {
    await this.producer.disconnect();
    await this.consumer.disconnect();
  }
}

module.exports = { KafkaService };
