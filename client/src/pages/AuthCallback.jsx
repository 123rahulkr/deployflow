// import { useEffect } from "react";
// import { useNavigate } from "react-router-dom";

// export default function AuthCallback() {
//   const navigate = useNavigate();

//   useEffect(() => {
//     const params = new URLSearchParams(window.location.search);
//     const token = params.get("token");

//     if (token) {
//       localStorage.setItem("token", token);
//       navigate("/dashboard");
//     } else {
//       navigate("/login");
//     }
//   }, []);

//   return <p style={{ padding: "20px" }}>Logging you in...</p>;
// }
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

export default function AuthCallback() {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    if (!token) return;

    localStorage.setItem("token", token);
    navigate("/dashboard", { replace: true });
  }, [navigate]);

  return <p style={{ padding: "20px" }}>Logging you in...</p>;
}
