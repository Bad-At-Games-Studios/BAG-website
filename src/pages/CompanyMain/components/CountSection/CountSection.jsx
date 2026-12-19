import { useEffect, useRef, useState } from "react";

import "./style/CountSectionResStyle.css";

const CountSection = () => {
  const count = [
    {
      id: 1,
      countname: "years making games",
      countnumbers: Math.max(0, new Date().getFullYear() - 2025),
    },

    {
      id: 2,
      countname: "projects published",
      countnumbers: 3,
    },

    {
      id: 3,
      countname: "projects in the works",
      countnumbers: 2,
    },
  ];

  const sectionRef = useRef(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;

    if (!section || hasStarted) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setHasStarted(true);
          observer.disconnect();
        }
      },
      {
        threshold: 0.3,
      },
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, [hasStarted]);

  useEffect(() => {
    if (!hasStarted || !count?.length) return;

    const duration = 2000;
    const startTime = performance.now();

    let animationFrame;

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;

      const currentProgress = Math.min(elapsed / duration, 1);

      const easedProgress = 1 - Math.pow(1 - currentProgress, 3);

      setProgress(easedProgress);

      if (currentProgress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animationFrame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrame);
  }, [hasStarted,count?.length]);

  return (
    <section className="count-section" ref={sectionRef}>
      {count?.map((each) => {
        const target = Number(each.countnumbers);

        const currentNumber = Math.floor(target * progress);

        return (
          <div className="count-cnt" key={each.id}>
            <h1 className="big-text">
              {currentNumber}

              <span>{each.countname === "years making games" ? "+" : ""}</span>
            </h1>

            <div className="title">
              <p>{each.countname}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
};

export default CountSection;
