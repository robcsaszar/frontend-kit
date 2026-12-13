export function Card({ plan, onChoose }) {
  return (
    <section className="plans">
      {/* <div className="price">old</div> */}
      <div className="price" data-plan={plan.id}>
        <strong>{plan.price}</strong>
        <span>per month</span>
      </div>
      <button type="button" onClick={() => onChoose(plan)}>Choose plan</button>
    </section>
  );
}
