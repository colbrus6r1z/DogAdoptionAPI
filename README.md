The folder structure designed by our software architects ensures adherence to best practices:

- `controllers`: Contains the logic for handling incoming requests and returning responses to the client.
- `models`: Defines the data models and interacts directly with the database.
- `routes`: Manages the routes of your API, directing requests to the appropriate controller.
- `middlewares`: Houses custom middleware functions, including authentication and rate limiting.
- `.env`: Stores environment variables, such as database connection strings and the JWT secret.
- `app.js`: The main entry point of your application, where you configure the Express app and connect all the pieces.
- `db.js`: Manages the database connection.
- `package.json`: Keeps track of npm packages and scripts necessary for your project.

This structure provides a solid foundation for building a well-organized, scalable backend service. By separating concerns into dedicated directories and files, your project remains clean, navigable, and easier to debug and extend.

View the rubric for this assessment [here](https://storage.googleapis.com/hatchways.appspot.com/employers/springboard/student_rubrics/Dog%20Adoption%20Platform%20Rubric.pdf)

## Setup

1. Set `MONGODB_URI`, `DB_NAME`, `JWT_SECRET`, and `PORT` in `.env`.
2. Install dependencies with `npm install`.
3. Start the API with `npm start` or `npm run dev`.
4. Run the endpoint suite with `npm test`.
5. Open `http://localhost:3000` for the Paws & Home adoption front end.

## API routes

All protected routes require `Authorization: Bearer <token>`.

The API applies a global in-memory rate limit to each client IP. `RATE_LIMIT_WINDOW_MS` and `RATE_LIMIT_MAX` configure the window and request allowance; the defaults are 15 minutes and 100 requests.

| Method | Route | Description |
| --- | --- | --- |
| POST | `/api/users/register` | Register a user with `username` and `password`. |
| POST | `/api/users/login` | Authenticate a user and receive a 24-hour JWT. |
| POST | `/api/dogs` | Register an available dog with `name` and `description`. |
| POST | `/api/dogs/:id/adopt` | Adopt a dog with a required `thankYouMessage`. |
| DELETE | `/api/dogs/:id` | Remove an available dog owned by the authenticated user. |
| GET | `/api/dogs/available?page=1&limit=10` | Browse available dogs (public). |
| GET | `/api/dogs/owned?status=available|adopted&page=1&limit=10` | List owned dogs with optional status filtering and pagination. |
| GET | `/api/dogs/adopted?page=1&limit=10` | List dogs adopted by the authenticated user. |
