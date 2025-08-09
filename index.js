const express = require("express");
require("dotenv").config();
const app = express();
const cors = require("cors");
const admin = require("firebase-admin");

const {
  MongoClient,
  ServerApiVersion,
  Collection,
  ObjectId,
} = require("mongodb");

const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
// const decodedKey = Buffer.from(process.env.FB_SERVICE_KEY, "base64").toString(
//   "utf-8"
// );
// const serviceAccount = JSON.parse(decodedKey);
const decodedKey = Buffer.from(process.env.FB_SERVICE_KEY, "base64").toString();

var serviceAccount = JSON.parse(decodedKey);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.fe99gj2.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

const verifyFirebaseToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).send({ message: "Unauthorized: No token provided" });
  }
  const token = authHeader.split(" ")[1];
  try {
    const decodeUser = await admin.auth().verifyIdToken(token);
    req.decodeUser = decodeUser;
    next();
  } catch (error) {
    return res.status(401).send({ message: "Unauthorized: Invalid token" });
  }
};

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    // await client.connect();

    const database = client.db("bookshelfDB");
    const books = database.collection("books");
    const reviewCollection = database.collection("reviewCollection");
    // books CRUD operation

    app.get("/books", async (req, res) => {
      const readingStatus = req.query.readingStatus;
      const search = req.query.search;
      let query = {};
      if (readingStatus) {
        query.readingStatus = readingStatus;
      }
      if (search) {
        query.title = { $regex: search, $options: "i" };
      }
      const cursor = books.find(query);
      const result = await cursor.toArray();
      res.send(result);
    });
    app.get("/books/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      // console.log(id);
      const query = { _id: new ObjectId(id) };
      const result = await books.findOne(query);
      res.send(result);
    });
    app.get("/email/:email", verifyFirebaseToken, async (req, res) => {
      const email = req.params.email;
      if (email !== req.decodeUser.email) {
        return res.status(403).send("Forbidden access");
      }
      const query = { email: email };
      const result = await books.find(query).toArray();
      res.send(result);
    });
    app.get("/category/:category", verifyFirebaseToken, async (req, res) => {
      const category = req.params.category;
      const result = await books.find({ category }).toArray();
      res.send(result);
    });
    app.get("/upvote", async (req, res) => {
      const result = await books.find().sort({ upvote: -1 }).limit(6).toArray();
      res.send(result);
    });
    app.post("/books", verifyFirebaseToken, async (req, res) => {
      const body = req.body;
      // console.log(body.email);
      if (body.email !== req.decodeUser.email) {
        return res.status(403).send("Forbidden access");
      }
      const result = await books.insertOne(body);
      res.send(result);
    });
    app.put("/update/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const book = req.body;
      // console.log(book.email);
      if (book.email !== req.decodeUser.email) {
        return res.status(403).send("Forbidden access.");
      }
      const filter = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: book,
      };
      const result = await books.updateOne(filter, updateDoc);
      res.send(result);
    });
    app.patch("/upvote/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const filter = { _id: new ObjectId(id) };
      const updateDoc = {
        $inc: { upvote: 1 },
      };
      const result = await books.findOneAndUpdate(filter, updateDoc, {
        returnDocument: "after",
      });
      res.send(result);
    });
    app.patch("/update/status/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const { readingStatus } = req.body;
      const filter = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: {
          readingStatus,
        },
      };
      const result = await books.updateOne(filter, updateDoc);
      res.send(result);
    });
    app.delete("/delete/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const book = await books.findOne(query);

      if (!book) {
        return res.status(404).send({ message: "Book not found" });
      }
      if (book.email !== req.decodeUser.email) {
        return res.status(403).send("Forbidden access");
      }
      const result = await books.deleteOne(query);
      res.send(result);
    });

    // review CRUD operations
    app.get("/review", verifyFirebaseToken, async (req, res) => {
      const cursor = reviewCollection.find();
      const result = await cursor.toArray();
      res.send(result);
    });
    app.post("/review", verifyFirebaseToken, async (req, res) => {
      const review = req.body;
      // console.log(review.email);
      if (review.email !== req.decodeUser.email) {
        return res.status(403).send("Forbidden access");
      }
      const result = await reviewCollection.insertOne(review);
      res.send(result);
    });

    app.put("/review/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const updateReview = req.body;
      const filter = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: updateReview,
      };
      const result = await reviewCollection.updateOne(filter, updateDoc);
      res.send(result);
    });
    app.delete("/review/delete/:id", verifyFirebaseToken, async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await reviewCollection.deleteOne(query);
      res.send(result);
    });

    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
    // );
  } finally {
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("this is bookshelf web app server");
});

app.listen(port, () => {
  console.log(`Bookshelf web app listening on port ${port}`);
});
